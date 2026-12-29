import { db, type OfflineChapter, type OfflineDownload } from '$lib/features/offline-db';
import { liveQuery } from 'dexie';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { createLogger } from '$lib/shared/lib/logger';
import { withCrossTabLock } from '$lib/shared/lib/web-locks';
import { getMediaUrlCandidates } from '$lib/shared/lib/utils';
import {
	parseContentLength,
	hasEnoughQuotaForDownload,
	exceedsDownloadLimit,
	MAX_DOWNLOAD_BYTES,
	buildCorsUrl
} from '$lib/features/downloads/model/downloadUtils';
import { audioVersionKey, opfsAudioFileName, splitAudioVersionKey } from '$lib/entities/audio';
import { strings } from '$lib/shared/constants';
import type { BroadcastState } from '$lib/entities/broadcast';
import {
	broadcastReplayDownloadKey,
	isBroadcastReplaySnapshotOutdated,
	type BroadcastReplayAudioFile,
	type BroadcastReplaySnapshot
} from '$lib/entities/broadcast';

const log = createLogger('Downloads');

function downloadKey(chapterId: string, versionId = 'default'): string {
	return audioVersionKey(chapterId, versionId);
}

function storageFileName(key: string, baseChapterId?: string, versionId?: string): string {
	const parsed = splitAudioVersionKey(key);
	return opfsAudioFileName(baseChapterId ?? parsed.chapterId, versionId ?? parsed.versionId);
}

export interface DownloadSource {
	chapterId: string;
	versionId?: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
	volumeId?: string;
}

export interface DownloadStats {
	percentage: number;
	downloadedBytes: number;
	totalBytes: number;
}

const activeDownloads = new SvelteMap<string, AbortController>();
const activeJobs = new SvelteMap<string, Promise<void>>();
let processingQueue = false;
let recoveryPromise: Promise<void> | null = null;

let downloads = $state.raw<OfflineDownload[]>([]);
let chapters = $state.raw<OfflineChapter[]>([]);
const progressMap = $state<Record<string, DownloadStats>>({});

interface AudioTransferParams {
	key: string;
	baseChapterId: string;
	versionId: string;
	audioUrl: string;
	controller: AbortController;
	onProgress?: (receivedBytes: number, totalBytes: number) => void | Promise<void>;
}

async function transferAudioToOpfs(params: AudioTransferParams): Promise<{ totalBytes: number }> {
	const { key, baseChapterId, versionId, audioUrl, controller, onProgress } = params;
	const opfsRoot = await navigator.storage.getDirectory();
	const opfsName = storageFileName(key, baseChapterId, versionId);

	const candidates = getMediaUrlCandidates(audioUrl);
	const urlsToTry = candidates.length > 0 ? candidates : [audioUrl];

	const fetchWithCors = async (urlStr: string) => {
		const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
		return fetch(buildCorsUrl(urlStr, baseUrl), { signal: controller.signal });
	};

	let response: Response | null = null;
	let lastErr: unknown = null;
	for (let idx = 0; idx < urlsToTry.length; idx += 1) {
		const candidateUrl = urlsToTry[idx];
		try {
			const res = await fetchWithCors(candidateUrl);
			if (!res.ok) {
				throw new Error(`HTTP error! status: ${res.status}`);
			}
			response = res;
			break;
		} catch (err) {
			if (controller.signal.aborted) throw err;
			lastErr = err;
			if (idx + 1 < urlsToTry.length) {
				log.warn(
					`Download of ${baseChapterId} (${versionId}) from ${candidateUrl} failed, trying fallback:`,
					err
				);
			}
		}
	}
	if (!response) {
		throw lastErr ?? new Error('Download failed');
	}

	const totalBytes = parseContentLength(response.headers.get('content-length'));
	if (exceedsDownloadLimit(totalBytes)) {
		await response.body?.cancel().catch(() => {});
		throw new Error(`Download is too large: ${totalBytes} bytes (max ${MAX_DOWNLOAD_BYTES}).`);
	}
	if (totalBytes === 0) {
		// Unknown size: still enforce the cap while streaming below.
		log.warn(
			`Download of ${baseChapterId} (${versionId}) has no Content-Length; enforcing the ${MAX_DOWNLOAD_BYTES}-byte cap while streaming.`
		);
	}

	if (navigator.storage && navigator.storage.estimate && totalBytes > 0) {
		const estimate = await navigator.storage.estimate();
		if (!hasEnoughQuotaForDownload(estimate, totalBytes)) {
			await response.body?.cancel().catch(() => {});
			throw new Error('Not enough storage space on device.');
		}
	}

	const reader = response.body?.getReader();
	let receivedBytes = 0;

	if (!reader) throw new Error('Stream reading not supported');

	// Clean previous cached copy if present
	try {
		const cache = await caches.open('audio-cache');
		for (const candidateUrl of urlsToTry) {
			await cache.delete(candidateUrl);
		}
		await cache.delete(audioUrl);
	} catch {
		// ignore
	}

	const fileHandle = await opfsRoot.getFileHandle(opfsName, { create: true });
	const writable = await fileHandle.createWritable();

	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;

			receivedBytes += value.length;
			// Content-Length may be missing or lie: reject the stream as soon as the
			// received bytes exceed the hard per-file cap.
			if (exceedsDownloadLimit(receivedBytes)) {
				throw new Error(`Download is too large: exceeds ${MAX_DOWNLOAD_BYTES} bytes.`);
			}
			const progressResult = onProgress?.(receivedBytes, totalBytes);
			if (progressResult) await progressResult;
			await writable.write(value);
		}
		await writable.close();
		if (totalBytes > 0 && receivedBytes !== totalBytes) {
			throw new Error(`Incomplete download: ${receivedBytes}/${totalBytes} bytes`);
		}
	} catch (e) {
		await writable.abort().catch(() => {});
		await opfsRoot.removeEntry(opfsName).catch(() => {});
		await reader.cancel().catch(() => {});
		throw e;
	}
	return { totalBytes: totalBytes > 0 ? totalBytes : receivedBytes };
}

async function recoverInterruptedDownloads(): Promise<void> {
	if (typeof navigator === 'undefined') return;
	await withCrossTabLock(
		'hedgehog:download-queue',
		async () => {
			if (activeDownloads.size > 0 || activeJobs.size > 0) return;
			const interrupted = await db.downloads.where('status').equals('downloading').toArray();
			if (interrupted.length === 0) return;
			const now = Date.now();
			await db.transaction('rw', db.downloads, async () => {
				for (const row of interrupted) {
					// The tab that owned these jobs is gone. Put the interrupted rows back
					// into the queue instead of leaving a permanent "downloading" block.
					await db.downloads.put({
						...row,
						status: 'queued',
						error: undefined,
						currentAudioKey: null,
						updatedAt: now
					});
				}
			});
			log.info(`Recovered ${interrupted.length} interrupted download(s)`);
		},
		{ ifAvailable: true, onBusy: () => undefined }
	);
}

if (typeof window !== 'undefined') {
	liveQuery(async () => {
		const downloadsList = await db.downloads.toArray();
		const chaptersList = await db.chapters.toArray();
		return { downloadsList, chaptersList };
	}).subscribe({
		next: (data) => {
			downloads = data.downloadsList;
			chapters = data.chaptersList;

			if (!recoveryPromise) {
				recoveryPromise = recoverInterruptedDownloads().catch((err) => {
					log.error('Downloads recovery error:', err);
				});
			}
			void recoveryPromise.then(() => {
				if (!processingQueue && downloads.some((d) => d.status === 'queued')) {
					processQueue();
				}
			});
		},
		error: (err) => {
			log.error('Downloads liveQuery subscription error:', err);
		}
	});
}

async function processQueue() {
	if (processingQueue) return;
	let didWork = false;
	await withCrossTabLock(
		'hedgehog:download-queue',
		async () => {
			if (processingQueue) return;

			if (activeDownloads.size > 0 || downloads.some((d) => d.status === 'downloading')) {
				return;
			}

			const queuedItems = downloads.filter((d) => d.status === 'queued');
			if (queuedItems.length === 0) return;

			queuedItems.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
			const nextDownload = queuedItems[0];
			const isReplay = nextDownload.kind === 'broadcast-replay';
			const baseChapterId = nextDownload.baseChapterId ?? nextDownload.chapterId;
			const chapterToDownload = isReplay ? undefined : chapters.find((c) => c.id === baseChapterId);

			if (!isReplay && !nextDownload.audioUrl && !chapterToDownload) {
				await db.downloads.delete(nextDownload.chapterId);
				didWork = true;
				return;
			}

			processingQueue = true;
			try {
				const job = isReplay
					? performBroadcastReplayDownload(nextDownload)
					: performDownload(nextDownload, chapterToDownload);
				activeJobs.set(nextDownload.chapterId, job);
				try {
					await job;
				} finally {
					activeJobs.delete(nextDownload.chapterId);
				}
				didWork = true;
			} finally {
				processingQueue = false;
			}
		},
		{ ifAvailable: true }
	);
	if (didWork && downloads.some((d) => d.status === 'queued')) {
		void processQueue();
	}
}

async function performDownload(download: OfflineDownload, chapter?: OfflineChapter) {
	const key = download.chapterId;
	if (activeDownloads.has(key)) return;

	const controller = new AbortController();
	activeDownloads.set(key, controller);

	// Best effort: ask the browser to keep OPFS data instead of evicting it
	// under storage pressure. Not supported everywhere, failure is harmless.
	if (navigator.storage?.persist) {
		void navigator.storage.persist().catch(() => {});
	}

	const audioUrl = download.audioUrl ?? chapter?.audioUrl;
	if (!audioUrl) {
		await db.downloads.put({
			...download,
			chapterId: key,
			status: 'error',
			error: strings.helpers.downloadNoAudioUrl,
			createdAt: download.createdAt ?? Date.now()
		});
		activeDownloads.delete(key);
		return;
	}

	progressMap[key] = { percentage: 0, downloadedBytes: 0, totalBytes: 0 };

	try {
		await db.downloads.put({
			...download,
			chapterId: key,
			status: 'downloading',
			progress: 0,
			createdAt: download.createdAt ?? Date.now()
		});

		const parsedKey = splitAudioVersionKey(key);
		const baseChapterId = download.baseChapterId ?? parsedKey.chapterId;
		const versionId = download.versionId ?? parsedKey.versionId;
		const result = await transferAudioToOpfs({
			key,
			baseChapterId,
			versionId,
			audioUrl,
			controller,
			onProgress: (receivedBytes, totalBytes) => {
				const pct = totalBytes > 0 ? Math.round((receivedBytes / totalBytes) * 100) : 0;
				progressMap[key] = { percentage: pct, downloadedBytes: receivedBytes, totalBytes };
			}
		});

		await db.downloads.put({
			...download,
			chapterId: key,
			status: 'downloaded',
			progress: 100,
			totalBytes: result.totalBytes,
			createdAt: download.createdAt ?? Date.now()
		});

		progressMap[key] = {
			percentage: 100,
			downloadedBytes: result.totalBytes,
			totalBytes: result.totalBytes
		};
	} catch (err: unknown) {
		if (err instanceof Error && err.name === 'AbortError') {
			log.debug(`Download of chapter ${key} was aborted`);
			// Do not leave the row in "downloading": it would block the queue.
			// A cancelled download has already removed its row: never resurrect it.
			if (await db.downloads.get(key)) {
				await db.downloads.put({
					...download,
					chapterId: key,
					status: 'error',
					error: strings.helpers.downloadCancelled,
					createdAt: download.createdAt ?? Date.now()
				});
			}
		} else {
			log.error(`Error downloading chapter ${key}:`, err);
			if (await db.downloads.get(key)) {
				await db.downloads.put({
					...download,
					chapterId: key,
					status: 'error',
					error: err instanceof Error ? err.message : String(err),
					createdAt: download.createdAt ?? Date.now()
				});
			}
		}
	} finally {
		activeDownloads.delete(key);
	}
}

function replayAudioKey(file: BroadcastReplayAudioFile): string {
	return file.key || audioVersionKey(file.chapterId, file.versionId ?? 'default');
}

function downloadAudioRefKeys(download: OfflineDownload): string[] {
	if (download.kind === 'broadcast-replay') {
		return (download.audioFiles ?? []).map(replayAudioKey);
	}
	const parsed = splitAudioVersionKey(download.chapterId);
	return [
		audioVersionKey(
			download.baseChapterId ?? parsed.chapterId,
			download.versionId ?? parsed.versionId
		)
	];
}

async function removeOpfsAudioByKey(key: string): Promise<void> {
	const { chapterId, versionId } = splitAudioVersionKey(key);
	try {
		const opfsRoot = await navigator.storage.getDirectory();
		const opfsName = storageFileName(key, chapterId, versionId);
		await opfsRoot.removeEntry(opfsName).catch((e: unknown) => {
			if (!(e instanceof Error && e.name === 'NotFoundError')) throw e;
		});
		const legacyName = key.replaceAll('::', '__');
		if (legacyName !== opfsName) await opfsRoot.removeEntry(legacyName).catch(() => {});
	} catch (e: unknown) {
		log.warn('Failed to remove audio file from OPFS:', e);
	}
}

async function audioKeyReferencedElsewhere(key: string, exceptChapterId: string): Promise<boolean> {
	const rows = await db.downloads.toArray();
	return rows.some(
		(row) => row.chapterId !== exceptChapterId && downloadAudioRefKeys(row).includes(key)
	);
}

async function cleanupUnusedReplayAudio(
	keys: Iterable<string>,
	exceptChapterId: string
): Promise<void> {
	for (const key of new Set(keys)) {
		if (await audioKeyReferencedElsewhere(key, exceptChapterId)) continue;
		await removeOpfsAudioByKey(key);
	}
}

async function performBroadcastReplayDownload(download: OfflineDownload) {
	const key = download.chapterId;
	if (activeDownloads.has(key)) return;
	const controller = new AbortController();
	activeDownloads.set(key, controller);
	if (navigator.storage?.persist) {
		void navigator.storage.persist().catch(() => {});
	}
	progressMap[key] = {
		percentage: download.progress ?? 0,
		downloadedBytes: download.downloadedBytes ?? 0,
		totalBytes: download.totalBytes ?? 0
	};
	try {
		const broadcastId = download.broadcastId;
		if (!broadcastId) throw new Error(strings.broadcasts.replayOfflineSnapshotMissing);
		const snapshot = await db.broadcastReplays.get(broadcastId);
		if (!snapshot) throw new Error(strings.broadcasts.replayOfflineSnapshotMissing);
		const files = download.audioFiles?.length ? download.audioFiles : snapshot.audioFiles;
		if (files.length === 0) throw new Error(strings.broadcasts.replayOfflineNoAudio);
		const fileKeys = new Set(files.map(replayAudioKey));
		const completed = new SvelteSet(
			(download.completedAudioKeys ?? []).filter((fileKey) => fileKeys.has(fileKey))
		);
		const opfsRoot = await navigator.storage.getDirectory();
		let committedBytes = 0;
		for (const fileKey of [...completed]) {
			const { chapterId, versionId } = splitAudioVersionKey(fileKey);
			const opfsName = opfsAudioFileName(chapterId, versionId);
			try {
				const existingFile = await (await opfsRoot.getFileHandle(opfsName)).getFile();
				committedBytes += existingFile.size;
			} catch {
				completed.delete(fileKey);
			}
		}
		// Reuse an existing OPFS file only when another finished download owns it;
		// a stray partial file from a crashed tab must never be treated as complete.
		const trustedKeys = new SvelteSet<string>();
		for (const row of await db.downloads.toArray()) {
			if (row.chapterId === key || row.status !== 'downloaded') continue;
			for (const refKey of downloadAudioRefKeys(row)) trustedKeys.add(refKey);
		}
		for (const file of files) {
			const fileKey = replayAudioKey(file);
			if (completed.has(fileKey) || !trustedKeys.has(fileKey)) continue;
			const opfsName = opfsAudioFileName(file.chapterId, file.versionId || 'default');
			try {
				const existingFile = await (await opfsRoot.getFileHandle(opfsName)).getFile();
				if (existingFile.size > 0) {
					completed.add(fileKey);
					committedBytes += existingFile.size;
				}
			} catch {
				// The other download's file is unavailable: fetch it below.
			}
		}
		let completedFiles = completed.size;
		let lastPersistedAt = Date.now();
		let current: OfflineDownload = {
			...download,
			kind: 'broadcast-replay',
			broadcastId,
			audioFiles: files,
			completedAudioKeys: [...completed],
			completedFiles,
			totalFiles: files.length,
			status: 'downloading',
			progress: Math.round((completedFiles / files.length) * 100),
			downloadedBytes: committedBytes,
			totalBytes: committedBytes,
			error: undefined,
			updatedAt: Date.now()
		};
		await db.downloads.put(current);
		progressMap[key] = {
			percentage: current.progress ?? 0,
			downloadedBytes: committedBytes,
			totalBytes: committedBytes
		};
		for (const file of files) {
			const fileKey = replayAudioKey(file);
			if (completed.has(fileKey)) continue;
			current = { ...current, currentAudioKey: fileKey, updatedAt: Date.now() };
			await db.downloads.put(current);
			const saved = await transferAudioToOpfs({
				key: fileKey,
				baseChapterId: file.chapterId,
				versionId: file.versionId || 'default',
				audioUrl: file.audioUrl,
				controller,
				onProgress: async (receivedBytes, fileTotalBytes) => {
					const fraction = fileTotalBytes > 0 ? Math.min(1, receivedBytes / fileTotalBytes) : 0;
					const percentage = Math.round(((completedFiles + fraction) / files.length) * 100);
					progressMap[key] = {
						percentage,
						downloadedBytes: committedBytes + receivedBytes,
						totalBytes: committedBytes + fileTotalBytes
					};
					const now = Date.now();
					if (now - lastPersistedAt >= 1000) {
						lastPersistedAt = now;
						current = {
							...current,
							status: 'downloading',
							progress: percentage,
							downloadedBytes: committedBytes + receivedBytes,
							totalBytes: committedBytes + fileTotalBytes,
							updatedAt: now
						};
						await db.downloads.put(current);
					}
				}
			});
			completed.add(fileKey);
			completedFiles = completed.size;
			committedBytes += saved.totalBytes;
			current = {
				...current,
				status: 'downloading',
				completedAudioKeys: [...completed],
				completedFiles,
				totalFiles: files.length,
				progress: Math.round((completedFiles / files.length) * 100),
				downloadedBytes: committedBytes,
				totalBytes: committedBytes,
				updatedAt: Date.now()
			};
			await db.downloads.put(current);
			progressMap[key] = {
				percentage: current.progress ?? 100,
				downloadedBytes: committedBytes,
				totalBytes: committedBytes
			};
		}
		const finalRow: OfflineDownload = {
			...current,
			status: 'downloaded',
			progress: 100,
			completedFiles: files.length,
			totalFiles: files.length,
			completedAudioKeys: [...completed],
			downloadedBytes: committedBytes,
			totalBytes: committedBytes,
			currentAudioKey: null,
			completedAt: Date.now(),
			updatedAt: Date.now(),
			error: undefined
		};
		if (await db.downloads.get(key)) await db.downloads.put(finalRow);
		progressMap[key] = {
			percentage: 100,
			downloadedBytes: committedBytes,
			totalBytes: committedBytes
		};
	} catch (err: unknown) {
		const aborted = err instanceof Error && err.name === 'AbortError';
		if (aborted) {
			log.debug(`Download of replay ${key} was aborted`);
		} else {
			log.error(`Error downloading replay ${key}:`, err);
		}
		const row = await db.downloads.get(key);
		if (row) {
			await db.downloads.put({
				...row,
				status: 'error',
				error: aborted
					? strings.helpers.downloadCancelled
					: err instanceof Error
						? err.message
						: String(err),
				currentAudioKey: null,
				updatedAt: Date.now()
			});
		}
	} finally {
		activeDownloads.delete(key);
	}
}

async function enqueueBroadcastReplayDownload(snapshot: BroadcastReplaySnapshot): Promise<void> {
	const key = broadcastReplayDownloadKey(snapshot.broadcastId);
	if (activeDownloads.has(key) || activeJobs.has(key)) {
		throw new Error(strings.broadcasts.replayOfflineBusy);
	}
	const existing = await db.downloads.get(key);
	const previous = existing?.kind === 'broadcast-replay' ? existing : undefined;
	const audioFiles = snapshot.audioFiles;
	const newKeys = new Set(audioFiles.map(replayAudioKey));
	const completed = (previous?.completedAudioKeys ?? []).filter((fileKey) => newKeys.has(fileKey));
	const oldKeys = previous ? downloadAudioRefKeys(previous) : [];
	const now = Date.now();
	const row: OfflineDownload = {
		...(previous ?? {}),
		chapterId: key,
		kind: 'broadcast-replay',
		broadcastId: snapshot.broadcastId,
		title: snapshot.broadcast.title,
		durationSeconds: snapshot.broadcast.programDurationSeconds,
		audioUrl: audioFiles[0]?.audioUrl,
		audioFiles,
		status: 'queued',
		progress: audioFiles.length > 0 ? Math.round((completed.length / audioFiles.length) * 100) : 0,
		totalFiles: audioFiles.length,
		completedFiles: completed.length,
		completedAudioKeys: completed,
		currentAudioKey: null,
		totalBytes: undefined,
		downloadedBytes: undefined,
		revision: snapshot.revision,
		stale: false,
		error: undefined,
		createdAt: previous?.createdAt ?? now,
		updatedAt: now,
		completedAt: undefined
	};
	await db.transaction('rw', [db.broadcastReplays, db.downloads], async () => {
		await db.broadcastReplays.put(snapshot);
		await db.downloads.put(row);
	});
	if (previous) {
		const obsolete = oldKeys.filter((oldKey) => !newKeys.has(oldKey));
		await cleanupUnusedReplayAudio(obsolete, key);
	}
	processQueue();
}

async function retryBroadcastReplayDownload(broadcastId: string): Promise<void> {
	const key = broadcastReplayDownloadKey(broadcastId);
	const row = await db.downloads.get(key);
	if (!row || row.kind !== 'broadcast-replay' || row.status !== 'error') return;
	await db.downloads.update(key, {
		status: 'queued',
		error: undefined,
		updatedAt: Date.now()
	});
	processQueue();
}

async function cancelBroadcastReplayDownload(broadcastId: string): Promise<void> {
	const key = broadcastReplayDownloadKey(broadcastId);
	const controller = activeDownloads.get(key);
	if (controller) controller.abort();
	await activeJobs.get(key)?.catch(() => {});
	const row = await db.downloads.get(key);
	if (!row || row.status === 'downloaded') return;
	await db.downloads.put({
		...row,
		status: 'error',
		error: strings.helpers.downloadCancelled,
		currentAudioKey: null,
		updatedAt: Date.now()
	});
}

async function deleteBroadcastReplayDownload(broadcastId: string): Promise<void> {
	const key = broadcastReplayDownloadKey(broadcastId);
	const controller = activeDownloads.get(key);
	if (controller) controller.abort();
	await activeJobs.get(key)?.catch(() => {});
	const [row, snapshot] = await Promise.all([
		db.downloads.get(key),
		db.broadcastReplays.get(broadcastId)
	]);
	const audioKeys = new Set<string>([
		...(row?.kind === 'broadcast-replay' ? downloadAudioRefKeys(row) : []),
		...(snapshot?.audioFiles ?? []).map(replayAudioKey)
	]);
	await db.transaction('rw', [db.broadcastReplays, db.downloads], async () => {
		await db.downloads.delete(key);
		await db.broadcastReplays.delete(broadcastId);
	});
	delete progressMap[key];
	await cleanupUnusedReplayAudio(audioKeys, key);
}

async function reconcileBroadcastReplayRevision(state: BroadcastState): Promise<void> {
	if (!state?.id) return;
	const key = broadcastReplayDownloadKey(state.id);
	const [snapshot, row] = await Promise.all([
		db.broadcastReplays.get(state.id),
		db.downloads.get(key)
	]);
	if (!snapshot || !row || row.kind !== 'broadcast-replay') return;
	const stale = isBroadcastReplaySnapshotOutdated(snapshot, state);
	if (Boolean(row.stale) === stale) return;
	await db.downloads.update(key, { stale, updatedAt: Date.now() });
}

export function useDownloads() {
	const replayDownloads = $derived(
		downloads
			.filter((d) => d.kind === 'broadcast-replay')
			.sort((a, b) => (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0))
	);
	const queued = $derived(
		downloads
			.filter((d) => d.kind !== 'broadcast-replay' && d.status === 'queued')
			.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))
	);
	const downloading = $derived(
		downloads.filter((d) => d.kind !== 'broadcast-replay' && d.status === 'downloading')
	);
	const downloaded = $derived(
		downloads.filter((d) => d.kind !== 'broadcast-replay' && d.status === 'downloaded')
	);

	const downloadingChapters = $derived(
		downloading
			.map((d) => {
				const ch = chapters.find((c) => c.id === (d.baseChapterId ?? d.chapterId));
				return { download: d, chapter: ch };
			})
			.filter(
				(item): item is { download: OfflineDownload; chapter: OfflineChapter } =>
					item.chapter !== undefined
			)
	);

	const queuedChapters = $derived(
		queued
			.map((d) => {
				const ch = chapters.find((c) => c.id === (d.baseChapterId ?? d.chapterId));
				return { download: d, chapter: ch };
			})
			.filter(
				(item): item is { download: OfflineDownload; chapter: OfflineChapter } =>
					item.chapter !== undefined
			)
	);

	const downloadedChapters = $derived(
		downloaded
			.map((d) => {
				const ch = chapters.find((c) => c.id === (d.baseChapterId ?? d.chapterId));
				return { download: d, chapter: ch };
			})
			.filter(
				(item): item is { download: OfflineDownload; chapter: OfflineChapter } =>
					item.chapter !== undefined
			)
	);

	async function enqueueSource(source: DownloadSource) {
		const versionId = source.versionId ?? 'default';
		const key = downloadKey(source.chapterId, versionId);
		await db.downloads.put({
			chapterId: key,
			baseChapterId: source.chapterId,
			versionId,
			title: source.title,
			audioUrl: source.audioUrl,
			durationSeconds: source.durationSeconds,
			volumeId: source.volumeId,
			status: 'queued',
			progress: 0,
			createdAt: Date.now()
		});
		processQueue();
	}

	async function enqueueDownload(chapter: OfflineChapter) {
		const rawChapter = $state.snapshot(chapter);
		await db.chapters.put(rawChapter);
		await enqueueSource({
			chapterId: chapter.id,
			versionId: 'default',
			title: chapter.title,
			audioUrl: chapter.audioUrl,
			durationSeconds: chapter.durationSeconds,
			volumeId: chapter.volumeId
		});
	}

	async function enqueueVersionDownload(
		chapter: OfflineChapter,
		version: { versionId: string; title: string; audioUrl: string; durationSeconds: number }
	) {
		await db.chapters.put($state.snapshot(chapter));
		await enqueueSource({
			chapterId: chapter.id,
			versionId: version.versionId,
			title: version.title || chapter.title,
			audioUrl: version.audioUrl,
			durationSeconds: version.durationSeconds,
			volumeId: chapter.volumeId
		});
	}

	async function enqueueVolume(
		volumeId: string,
		volumeChapters: OfflineChapter[],
		versionId = 'default',
		versions: Array<{
			chapterId: string;
			versionId: string;
			title: string;
			audioUrl: string;
			durationSeconds: number;
		}> = []
	) {
		const now = Date.now();
		const versionMap = new SvelteMap(versions.map((version) => [version.chapterId, version]));

		for (let i = 0; i < volumeChapters.length; i++) {
			const chapter = volumeChapters[i];
			const version = versionId === 'default' ? null : versionMap.get(chapter.id);
			if (versionId !== 'default' && !version) continue;
			const key = downloadKey(chapter.id, versionId);
			if (isDownloaded(key) || isDownloading(key) || isQueued(key)) continue;
			await db.chapters.put($state.snapshot(chapter));
			await db.downloads.put({
				chapterId: key,
				baseChapterId: chapter.id,
				versionId,
				title: version?.title || chapter.title,
				audioUrl: version?.audioUrl || chapter.audioUrl,
				durationSeconds: version?.durationSeconds || chapter.durationSeconds,
				volumeId,
				status: 'queued',
				progress: 0,
				createdAt: now + i
			});
		}

		processQueue();
	}

	async function cancelDownload(key: string, audioUrl?: string) {
		const download = downloads.find((item) => item.chapterId === key);
		if (download?.kind === 'broadcast-replay' && download.broadcastId) {
			await cancelBroadcastReplayDownload(download.broadcastId);
			return;
		}
		const parsedKey = splitAudioVersionKey(key);
		const baseChapterId = download?.baseChapterId ?? parsedKey.chapterId;
		const audioKey = audioVersionKey(baseChapterId, download?.versionId ?? parsedKey.versionId);
		const controller = activeDownloads.get(key);
		if (controller) {
			controller.abort();
			activeDownloads.delete(key);
		}
		// Wait for the running job to settle before removing its row and files.
		// Otherwise its catch can write an "error" row back after the delete and
		// OPFS cleanup races the still-running transfer.
		await activeJobs.get(key)?.catch(() => {});

		delete progressMap[key];

		let shared = false;
		try {
			shared = (await db.downloads.toArray()).some(
				(row) => row.chapterId !== key && downloadAudioRefKeys(row).includes(audioKey)
			);
		} catch {
			// Keep the audio file when references cannot be checked.
		}

		const targetAudioUrl =
			audioUrl ||
			download?.audioUrl ||
			chapters.find((c) => c.id === baseChapterId)?.audioUrl ||
			(await db.chapters.get(baseChapterId))?.audioUrl;

		if (!shared && targetAudioUrl) {
			try {
				const cache = await caches.open('audio-cache');
				await cache.delete(targetAudioUrl);
			} catch {
				// ignore
			}
		}

		if (!shared) {
			try {
				const opfsRoot = await navigator.storage.getDirectory();
				const opfsName = storageFileName(key, download?.baseChapterId, download?.versionId);
				await opfsRoot.removeEntry(opfsName);
				const legacyName = key.replaceAll('::', '__');
				if (legacyName !== opfsName) {
					await opfsRoot.removeEntry(legacyName).catch(() => {});
				}
			} catch (e: unknown) {
				if (e instanceof Error && e.name !== 'NotFoundError') {
					log.warn('Failed to remove audio file from OPFS:', e);
				}
			}
		}

		await db.downloads.delete(key);
		processQueue();
	}

	async function cancelVolumeQueue(volumeId: string) {
		const volumeChapterIds = chapters.filter((c) => c.volumeId === volumeId).map((c) => c.id);

		const toCancel = downloads.filter(
			(d) =>
				(d.status === 'queued' || d.status === 'downloading') &&
				(d.volumeId === volumeId || volumeChapterIds.includes(d.baseChapterId ?? d.chapterId))
		);

		for (const d of toCancel) {
			await cancelDownload(d.chapterId);
		}
	}

	async function cancelVolumeVersion(volumeId: string, versionId: string) {
		const toCancel = downloads.filter(
			(d) =>
				(d.volumeId === volumeId ||
					chapters.find((c) => c.id === (d.baseChapterId ?? d.chapterId))?.volumeId === volumeId) &&
				(d.versionId ?? 'default') === versionId &&
				(d.status === 'queued' || d.status === 'downloading')
		);
		for (const item of toCancel) await cancelDownload(item.chapterId);
	}

	async function cancelAllQueued() {
		const queuedItems = downloads.filter((d) => d.status === 'queued');
		for (const item of queuedItems) {
			if (item.kind === 'broadcast-replay' && item.broadcastId) {
				await cancelBroadcastReplayDownload(item.broadcastId);
			} else {
				await db.downloads.delete(item.chapterId);
			}
		}
	}

	async function deleteDownload(chapterId: string, audioUrl?: string) {
		await cancelDownload(chapterId, audioUrl);
	}

	async function deleteVolume(volumeId: string) {
		const ids = downloads
			.filter(
				(d) =>
					d.volumeId === volumeId ||
					chapters.find((c) => c.id === (d.baseChapterId ?? d.chapterId))?.volumeId === volumeId
			)
			.map((d) => d.chapterId);
		for (const id of ids) await cancelDownload(id);
	}

	async function deleteVolumeVersion(volumeId: string, versionId: string) {
		const ids = downloads
			.filter(
				(d) =>
					(d.volumeId === volumeId ||
						chapters.find((c) => c.id === (d.baseChapterId ?? d.chapterId))?.volumeId ===
							volumeId) &&
					(d.versionId ?? 'default') === versionId
			)
			.map((d) => d.chapterId);
		for (const id of ids) await cancelDownload(id);
	}

	function isDownloaded(chapterId: string): boolean {
		return downloads.some((d) => d.chapterId === chapterId && d.status === 'downloaded');
	}

	function isDownloading(chapterId: string): boolean {
		return downloads.some((d) => d.chapterId === chapterId && d.status === 'downloading');
	}

	function isQueued(chapterId: string): boolean {
		return downloads.some((d) => d.chapterId === chapterId && d.status === 'queued');
	}

	function getProgress(chapterId: string): DownloadStats {
		if (progressMap[chapterId] !== undefined) {
			return progressMap[chapterId];
		}
		const download = downloads.find((d) => d.chapterId === chapterId);

		const isDone = download?.status === 'downloaded';
		return {
			percentage: download?.progress ?? (isDone ? 100 : 0),
			downloadedBytes: isDone ? (download?.totalBytes ?? 0) : 0,
			totalBytes: download?.totalBytes ?? 0
		};
	}

	return {
		get downloads() {
			return downloads;
		},
		get replayDownloads() {
			return replayDownloads;
		},
		get downloading() {
			return downloading;
		},
		get downloaded() {
			return downloaded;
		},
		get queued() {
			return queued;
		},
		get downloadingChapters() {
			return downloadingChapters;
		},
		get downloadedChapters() {
			return downloadedChapters;
		},
		get queuedChapters() {
			return queuedChapters;
		},
		get progressMap() {
			return progressMap;
		},
		enqueueDownload,
		enqueueVersionDownload,
		enqueueVolume,
		enqueueBroadcastReplayDownload,
		retryBroadcastReplayDownload,
		cancelBroadcastReplayDownload,
		deleteBroadcastReplayDownload,
		reconcileBroadcastReplayRevision,
		cancelDownload,
		deleteDownload,
		deleteVolume,
		deleteVolumeVersion,
		cancelVolumeQueue,
		cancelVolumeVersion,
		cancelAllQueued,
		isDownloaded,
		isDownloading,
		isQueued,
		getProgress
	};
}
