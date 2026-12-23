import { createHash, randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, lte, lt, or, sql } from 'drizzle-orm';
import { createLogger } from '$lib/shared/lib/logger';
import {
	DRIVE_IMPORT_MAX_FILES,
	DRIVE_IMPORT_MAX_CHAPTER_NUMBER,
	DRIVE_IMPORT_MAX_TOTAL_BYTES,
	DRIVE_IMPORT_TITLE_MAX
} from '$lib/entities/drive/limits';
import { isDriveAudioFile } from '$lib/entities/drive/mapping';
import {
	buildDriveDownloadUrl,
	isValidDriveId,
	parseDriveFolderReference
} from '$lib/entities/drive/urls';
import { db } from '$lib/server/db';
import { isUniqueViolation } from '$lib/server/db/errors';
import { chapters, driveImportJobs, mediaAssets, volumes } from '$lib/server/db/schema';
import { DEFAULT_UPLOAD_SETTINGS, loadUploadSettings } from '$lib/server/site-settings';
import { registerMediaAsset } from '$lib/server/storage/media-catalog';
import {
	abortMultipartUpload,
	completeMultipartUpload,
	createMultipartUpload,
	deleteFromStorage,
	getS3Client,
	uploadMultipartPart
} from '$lib/server/storage/r2';
import { deleteUnusedStorageMedia } from '$lib/server/storage/r2-orphans';
import { fetchAllowedDrive } from '$lib/server/drive/http';
import { fetchDriveFolderListing, type DriveFolderListing } from '$lib/server/drive/listing';
import type {
	DriveImportAction,
	DriveImportItemState,
	DriveImportJobItem,
	DriveImportJobSnapshot,
	DriveImportJobState
} from '$lib/server/drive/job-types';

export type {
	DriveImportAction,
	DriveImportItemState,
	DriveImportJobItem,
	DriveImportJobSnapshot,
	DriveImportJobState
} from '$lib/server/drive/job-types';

const log = createLogger('DriveImport');

const PART_BYTES = 8 * 1024 * 1024;
const MAX_PARTS = 1000;
const JOB_TTL_MS = 60 * 60 * 1000;
const MAX_STORED_JOBS = 20;
/** Lease for the single worker that runs a Drive import job; heartbeat renews it. */
export const DRIVE_IMPORT_LEASE_MS = 2 * 60 * 1000;
const DRIVE_IMPORT_HEARTBEAT_MS = 30 * 1000;
const DRIVE_PREFLIGHT_TIMEOUT_MS = 20_000;
const DRIVE_FILE_TIMEOUT_MS = 15 * 60 * 1000;

interface DriveImportJob {
	id: string;
	ownerId: string;
	folderId: string;
	volumeId: string;
	bookId: string;
	status: DriveImportJobState;
	createdAt: number;
	startedAt: number | null;
	finishedAt: number | null;
	error: string | null;
	maxBytes: number;
	items: DriveImportJobItem[];
	leaseOwner: string | null;
	leaseExpiresAt: number | null;
}

interface DriveImportRequestItem {
	fileId: string;
	chapterNumber: number;
	title: string;
	action: DriveImportAction;
}

export type DriveImportStartResult =
	{ ok: true; jobId: string } | { ok: false; status: number; error: string };

interface UploadedDriveFile {
	url: string;
	key: string;
	sizeBytes: number;
	contentHash: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(status: number, error: string): DriveImportStartResult {
	return { ok: false, status, error };
}

function errorMessage(error: unknown): string {
	if (error instanceof Error) {
		if (error.name === 'TimeoutError' || error.name === 'AbortError') {
			return 'Истекло время ожидания загрузки файла из Google Drive';
		}
		return error.message.slice(0, 300) || 'Ошибка импорта';
	}
	return 'Неизвестная ошибка импорта';
}

function toRuntimeJob(row: typeof driveImportJobs.$inferSelect): DriveImportJob {
	return {
		id: row.id,
		ownerId: row.ownerId,
		folderId: row.folderId,
		volumeId: row.volumeId,
		bookId: row.bookId,
		status: row.status as DriveImportJobState,
		createdAt: row.createdAt.getTime(),
		startedAt: row.startedAt ? row.startedAt.getTime() : null,
		finishedAt: row.finishedAt ? row.finishedAt.getTime() : null,
		error: row.error,
		maxBytes: Number(row.maxBytes),
		items: row.items,
		leaseOwner: row.leaseOwner,
		leaseExpiresAt: row.leaseExpiresAt ? row.leaseExpiresAt.getTime() : null
	};
}

async function pruneFinishedJobs(): Promise<void> {
	const now = Date.now();
	await db
		.delete(driveImportJobs)
		.where(
			and(
				inArray(driveImportJobs.status, ['done', 'failed']),
				lt(driveImportJobs.finishedAt, new Date(now - JOB_TTL_MS))
			)
		);
	const [totalRow] = await db.select({ count: sql<number>`count(*)::int` }).from(driveImportJobs);
	const excess = Number(totalRow?.count ?? 0) - MAX_STORED_JOBS;
	if (excess <= 0) return;
	const oldest = await db
		.select({ id: driveImportJobs.id })
		.from(driveImportJobs)
		.where(inArray(driveImportJobs.status, ['done', 'failed']))
		.orderBy(asc(driveImportJobs.finishedAt), asc(driveImportJobs.id))
		.limit(excess);
	if (oldest.length > 0) {
		await db.delete(driveImportJobs).where(
			inArray(
				driveImportJobs.id,
				oldest.map((row) => row.id)
			)
		);
	}
}

async function hasActiveJobForOwner(ownerId: string): Promise<boolean> {
	const [row] = await db
		.select({ id: driveImportJobs.id })
		.from(driveImportJobs)
		.where(
			and(
				eq(driveImportJobs.ownerId, ownerId),
				inArray(driveImportJobs.status, ['queued', 'running'])
			)
		)
		.limit(1);
	return Boolean(row);
}

function buildChapterId(volumeId: string, chapterNumber: number): string {
	const suffix = randomUUID().slice(0, 6);
	const candidate = volumeId + '_ch_' + chapterNumber + '_' + suffix;
	if (candidate.length <= 128) return candidate;
	return 'ch_' + chapterNumber + '_' + randomUUID().replace(/-/g, '').slice(0, 20);
}

function baseContentType(value: string | null): string {
	return (value ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
}

export function parseDriveContentRangeTotal(header: string | null): number | null {
	if (!header) return null;
	const match = /^bytes\s+\d+-\d+\/(\d+)$/i.exec(header.trim());
	if (!match) return null;
	const total = Number(match[1]);
	return Number.isSafeInteger(total) && total > 0 ? total : null;
}

/** Reads at most 512 bytes of the Drive response and never buffers a whole file. */
async function readDriveHead(fileId: string, totalSize: number): Promise<Buffer> {
	const response = await fetchAllowedDrive(buildDriveDownloadUrl(fileId), {
		headers: { range: 'bytes=0-511', 'accept-encoding': 'identity' },
		signal: AbortSignal.timeout(DRIVE_PREFLIGHT_TIMEOUT_MS)
	});
	try {
		if (response.status !== 206 && response.status !== 200) {
			throw new Error('Google Drive не отдал файл (HTTP ' + response.status + ')');
		}
		if (baseContentType(response.headers.get('content-type')) !== 'audio/mpeg') {
			throw new Error('Файл из Google Drive не является MP3-аудио');
		}
		let expectedTotal: number | null;
		if (response.status === 206) {
			expectedTotal = parseDriveContentRangeTotal(response.headers.get('content-range'));
			if (expectedTotal === null) {
				throw new Error('Google Drive вернул некорректный диапазон файла');
			}
		} else {
			const length = Number(response.headers.get('content-length') ?? '');
			if (!Number.isFinite(length) || length <= 0) {
				throw new Error('Google Drive не сообщил размер файла');
			}
			expectedTotal = length;
		}
		if (expectedTotal !== totalSize) {
			throw new Error('Размер файла в Google Drive изменился — обновите список и повторите импорт');
		}
		const body = response.body;
		if (!body) throw new Error('Google Drive вернул пустой ответ');
		const reader = body.getReader();
		const chunks: Buffer[] = [];
		let received = 0;
		try {
			while (received < 512) {
				const { done, value } = await reader.read();
				if (done) break;
				if (!value || value.byteLength === 0) continue;
				const needed = Math.min(512 - received, value.byteLength);
				chunks.push(Buffer.from(value.subarray(0, needed)));
				received += needed;
				if (needed < value.byteLength) break;
			}
		} finally {
			await reader.cancel().catch(() => {});
		}
		if (received < 4) throw new Error('Google Drive вернул слишком короткий файл');
		return Buffer.concat(chunks, received);
	} catch (error) {
		await response.body?.cancel().catch(() => {});
		throw error;
	}
}

async function flushPart(params: {
	key: string;
	uploadId: string;
	partNumber: number;
	body: Buffer;
}): Promise<{ partNumber: number; etag: string }> {
	let lastError: unknown;
	for (let attempt = 0; attempt < 3; attempt += 1) {
		try {
			return await uploadMultipartPart(params);
		} catch (error) {
			lastError = error;
			if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
		}
	}
	throw lastError instanceof Error ? lastError : new Error('Не удалось загрузить часть файла в R2');
}

async function uploadDriveFileToR2(params: {
	fileId: string;
	fileName: string;
	totalSize: number;
	maxBytes: number;
	onProgress: (bytes: number) => void;
}): Promise<UploadedDriveFile> {
	const { fileId, fileName, totalSize, maxBytes, onProgress } = params;
	const headBytes = await readDriveHead(fileId, totalSize);
	const upload = await createMultipartUpload({
		type: 'audio',
		folder: 'audio',
		originalName: fileName,
		totalSize,
		maxBytes,
		headBytes
	});
	if (!upload) {
		throw new Error('R2 не настроен — импорт из Google Drive недоступен');
	}

	const hash = createHash('sha256');
	const parts: Array<{ partNumber: number; etag: string }> = [];
	let completed = false;
	try {
		const response = await fetchAllowedDrive(buildDriveDownloadUrl(fileId), {
			headers: { 'accept-encoding': 'identity', accept: 'audio/mpeg,*/*' },
			signal: AbortSignal.timeout(DRIVE_FILE_TIMEOUT_MS)
		});
		if (response.status !== 200) {
			await response.body?.cancel().catch(() => {});
			throw new Error('Не удалось скачать файл из Google Drive (HTTP ' + response.status + ')');
		}
		if (baseContentType(response.headers.get('content-type')) !== 'audio/mpeg') {
			await response.body?.cancel().catch(() => {});
			throw new Error('Google Drive вернул не MP3-аудио');
		}
		const contentLength = Number(response.headers.get('content-length') ?? '');
		if (!Number.isFinite(contentLength) || contentLength !== totalSize) {
			await response.body?.cancel().catch(() => {});
			throw new Error('Размер файла из Google Drive не совпадает с ожидаемым');
		}
		if (!response.body) throw new Error('Google Drive вернул пустой файл');
		const reader = response.body.getReader();
		const partBuffer = Buffer.allocUnsafe(PART_BYTES);
		let buffered = 0;
		let received = 0;
		let partNumber = 0;

		const flush = async (): Promise<void> => {
			if (buffered === 0) return;
			partNumber += 1;
			if (partNumber > MAX_PARTS) throw new Error('Файл слишком большой для multipart-загрузки');
			const body = Buffer.from(partBuffer.subarray(0, buffered));
			buffered = 0;
			const uploadedPart = await flushPart({
				key: upload.key,
				uploadId: upload.uploadId,
				partNumber,
				body
			});
			parts.push(uploadedPart);
			onProgress(received);
		};

		try {
			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				if (!value || value.byteLength === 0) continue;
				const chunk = Buffer.from(value);
				received += chunk.length;
				if (received > totalSize) {
					throw new Error('Google Drive вернул больше байт, чем ожидалось');
				}
				hash.update(chunk);
				let offset = 0;
				while (offset < chunk.length) {
					const take = Math.min(PART_BYTES - buffered, chunk.length - offset);
					chunk.copy(partBuffer, buffered, offset, offset + take);
					buffered += take;
					offset += take;
					if (buffered === PART_BYTES) await flush();
				}
			}
			if (received !== totalSize) {
				throw new Error('Файл из Google Drive скачан не полностью');
			}
			if (buffered > 0) await flush();
			if (partNumber === 0) throw new Error('Файл из Google Drive пустой');
		} finally {
			await reader.cancel().catch(() => {});
		}

		const completedUpload = await completeMultipartUpload({
			key: upload.key,
			uploadId: upload.uploadId,
			parts
		});
		completed = true;
		return {
			url: completedUpload.url,
			key: completedUpload.key,
			sizeBytes: totalSize,
			contentHash: hash.digest('hex')
		};
	} catch (error) {
		if (!completed) {
			await abortMultipartUpload({ key: upload.key, uploadId: upload.uploadId }).catch(() => {});
		}
		throw error;
	}
}

async function importSingleDriveItem(
	job: DriveImportJob,
	item: DriveImportJobItem,
	onProgress?: () => void
): Promise<void> {
	item.status = 'downloading';
	item.bytesDone = 0;
	item.error = null;
	const uploaded = await uploadDriveFileToR2({
		fileId: item.fileId,
		fileName: item.name,
		totalSize: item.size,
		maxBytes: job.maxBytes,
		onProgress: (bytes) => {
			item.bytesDone = bytes;
			onProgress?.();
		}
	});
	item.bytesDone = uploaded.sizeBytes;
	item.status = 'saving';

	try {
		await registerMediaAsset({
			key: uploaded.key,
			url: uploaded.url,
			type: 'audio',
			folder: 'audio',
			originalName: item.name,
			mimeType: 'audio/mpeg',
			sizeBytes: uploaded.sizeBytes,
			contentHash: uploaded.contentHash,
			bookId: job.bookId,
			volumeId: job.volumeId,
			uploadedBy: job.ownerId
		});
	} catch (error) {
		await deleteFromStorage(uploaded.url).catch(() => {});
		log.warn('Failed to register imported Drive audio in media catalog:', error);
		throw new Error('Не удалось добавить аудио в медиатеку', { cause: error });
	}

	let oldAudioUrl: string | null = null;
	try {
		if (item.action === 'update') {
			const [existing] = await db
				.select({ id: chapters.id, title: chapters.title, audioUrl: chapters.audioUrl })
				.from(chapters)
				.where(
					and(eq(chapters.volumeId, job.volumeId), eq(chapters.chapterNumber, item.chapterNumber))
				)
				.limit(1);
			if (!existing) {
				throw new Error(
					'Глава ' +
						item.chapterNumber +
						' не найдена в томе — возможно, её удалили во время импорта'
				);
			}
			await db
				.update(chapters)
				.set({ audioUrl: uploaded.url, audioSizeBytes: uploaded.sizeBytes })
				.where(eq(chapters.id, existing.id));
			item.chapterId = existing.id;
			item.title = existing.title;
			oldAudioUrl = existing.audioUrl;
		} else {
			const [existing] = await db
				.select({ id: chapters.id })
				.from(chapters)
				.where(
					and(eq(chapters.volumeId, job.volumeId), eq(chapters.chapterNumber, item.chapterNumber))
				)
				.limit(1);
			if (existing) {
				throw new Error(
					'Глава ' + item.chapterNumber + ' уже существует в томе — выберите замену аудио'
				);
			}
			const id = buildChapterId(job.volumeId, item.chapterNumber);
			await db.insert(chapters).values({
				id,
				volumeId: job.volumeId,
				chapterNumber: item.chapterNumber,
				title: item.title.slice(0, DRIVE_IMPORT_TITLE_MAX),
				audioUrl: uploaded.url,
				audioSizeBytes: uploaded.sizeBytes,
				durationSeconds: 0,
				published: false
			});
			item.chapterId = id;
		}
	} catch (error) {
		await deleteFromStorage(uploaded.url).catch(() => {});
		await db
			.delete(mediaAssets)
			.where(eq(mediaAssets.key, uploaded.key))
			.catch(() => {});
		throw error instanceof Error ? error : new Error('Не удалось сохранить главу');
	}

	if (oldAudioUrl && oldAudioUrl !== uploaded.url) {
		try {
			await deleteUnusedStorageMedia([oldAudioUrl]);
		} catch (error) {
			log.warn('Failed to clean up replaced Drive audio:', error);
		}
	}
}

interface DriveLeaseHeartbeat {
	stop(): void;
	lost(): boolean;
}

function startDriveLeaseHeartbeat(jobId: string, leaseOwner: string): DriveLeaseHeartbeat {
	let lost = false;
	const timer = setInterval(() => {
		void db
			.update(driveImportJobs)
			.set({ leaseExpiresAt: new Date(Date.now() + DRIVE_IMPORT_LEASE_MS) })
			.where(
				and(
					eq(driveImportJobs.id, jobId),
					eq(driveImportJobs.status, 'running'),
					eq(driveImportJobs.leaseOwner, leaseOwner)
				)
			)
			.returning({ id: driveImportJobs.id })
			.then((rows) => {
				if (rows.length === 0) lost = true;
			})
			.catch((error) => log.warn('Drive import lease heartbeat failed:', error));
	}, DRIVE_IMPORT_HEARTBEAT_MS);
	timer.unref?.();
	return { stop: () => clearInterval(timer), lost: () => lost };
}

async function saveDriveImportJob(
	job: DriveImportJob,
	leaseOwner: string,
	final: boolean
): Promise<boolean> {
	const updated = await db
		.update(driveImportJobs)
		.set({
			status: job.status,
			error: job.error,
			items: job.items,
			startedAt: job.startedAt === null ? null : new Date(job.startedAt),
			finishedAt: job.finishedAt === null ? null : new Date(job.finishedAt),
			leaseOwner: final ? null : leaseOwner,
			leaseExpiresAt: final ? null : new Date(Date.now() + DRIVE_IMPORT_LEASE_MS)
		})
		.where(
			and(
				eq(driveImportJobs.id, job.id),
				eq(driveImportJobs.status, 'running'),
				eq(driveImportJobs.leaseOwner, leaseOwner)
			)
		)
		.returning({ id: driveImportJobs.id });
	return updated.length > 0;
}

async function runDriveImportJob(job: DriveImportJob, leaseOwner: string): Promise<void> {
	log.info('Starting Google Drive import job ' + job.id + ' (' + job.items.length + ' files)');
	const heartbeat = startDriveLeaseHeartbeat(job.id, leaseOwner);
	let leaseLost = false;
	let saveChain: Promise<boolean> = Promise.resolve(true);
	const persist = (final = false): Promise<boolean> => {
		saveChain = saveChain.then(async () => {
			if (leaseLost) return false;
			if (heartbeat.lost()) {
				leaseLost = true;
				return false;
			}
			let ok: boolean;
			try {
				ok = await saveDriveImportJob(job, leaseOwner, final);
			} catch (error) {
				log.warn('Failed to persist Drive import job:', error);
				return false;
			}
			if (!ok) {
				leaseLost = true;
				log.warn('Drive import job lease lost: ' + job.id);
			}
			return ok;
		});
		return saveChain;
	};
	let lastProgressSave = 0;
	try {
		for (const item of job.items) {
			if (item.status === 'done') continue;
			if (heartbeat.lost()) {
				leaseLost = true;
				break;
			}
			item.status = 'downloading';
			item.bytesDone = 0;
			item.error = null;
			if (!(await persist())) break;
			try {
				await importSingleDriveItem(job, item, () => {
					const now = Date.now();
					if (now - lastProgressSave < 1000) return;
					lastProgressSave = now;
					void persist();
				});
				item.status = 'done';
			} catch (error) {
				item.status = 'failed';
				item.error = errorMessage(error);
				log.warn('Drive import item failed: ' + item.fileId + ' — ' + item.error);
			}
			if (heartbeat.lost()) {
				leaseLost = true;
				break;
			}
			if (!(await persist())) break;
		}
		if (leaseLost) {
			log.warn('Google Drive import job stopped after losing its lease: ' + job.id);
			return;
		}
		job.status = 'done';
		job.finishedAt = Date.now();
		job.error = null;
		if (!(await persist(true))) {
			log.warn('Google Drive import job could not be finalized after losing its lease: ' + job.id);
			return;
		}
		log.info('Finished Google Drive import job ' + job.id);
	} catch (error) {
		if (leaseLost) return;
		job.status = 'failed';
		job.error = errorMessage(error);
		job.finishedAt = Date.now();
		log.error('Google Drive import job crashed: ' + job.id, error);
		await persist(true).catch(() => {});
	} finally {
		heartbeat.stop();
	}
}

export async function claimNextDriveImportJob(now = new Date()): Promise<DriveImportJob | null> {
	const leaseOwner = 'drive-' + process.pid + '-' + randomUUID().slice(0, 12);
	return db.transaction(async (tx) => {
		const [candidate] = await tx
			.select()
			.from(driveImportJobs)
			.where(
				or(
					eq(driveImportJobs.status, 'queued'),
					and(eq(driveImportJobs.status, 'running'), lte(driveImportJobs.leaseExpiresAt, now))
				)
			)
			.orderBy(asc(driveImportJobs.createdAt), asc(driveImportJobs.id))
			.limit(1)
			.for('update', { skipLocked: true });
		if (!candidate) return null;
		const items = candidate.items.map((item) =>
			item.status === 'downloading' || item.status === 'saving'
				? { ...item, status: 'pending' as DriveImportItemState, bytesDone: 0, error: null }
				: item
		);
		const [claimed] = await tx
			.update(driveImportJobs)
			.set({
				status: 'running',
				error: null,
				items,
				startedAt: candidate.startedAt ?? now,
				leaseOwner,
				leaseExpiresAt: new Date(now.getTime() + DRIVE_IMPORT_LEASE_MS)
			})
			.where(eq(driveImportJobs.id, candidate.id))
			.returning();
		return claimed ? toRuntimeJob(claimed) : null;
	});
}

let activeDriveDrain: Promise<number> | null = null;
let driveRerunRequested = false;

export function kickDriveImportQueue(): void {
	void drainDriveImportQueue().catch((error) =>
		log.error('Drive import queue drain crashed:', error)
	);
}

/**
 * Drains queued Drive import jobs with a DB lease. A restarted or second
 * process reclaims queued jobs and jobs whose lease expired after a crash.
 */
export async function drainDriveImportQueue(options: { maxJobs?: number } = {}): Promise<number> {
	if (activeDriveDrain) {
		driveRerunRequested = true;
		return activeDriveDrain;
	}
	const run = (async () => {
		let processed = 0;
		const maxJobs = Math.max(1, Math.min(100, options.maxJobs ?? 5));
		try {
			do {
				driveRerunRequested = false;
				for (let i = 0; i < maxJobs; i += 1) {
					const job = await claimNextDriveImportJob();
					if (!job || !job.leaseOwner) break;
					processed += 1;
					await runDriveImportJob(job, job.leaseOwner);
				}
			} while (driveRerunRequested);
			return processed;
		} finally {
			activeDriveDrain = null;
			if (driveRerunRequested) kickDriveImportQueue();
		}
	})();
	activeDriveDrain = run;
	return run;
}

export async function startDriveImportJob(
	ownerId: string,
	body: unknown
): Promise<DriveImportStartResult> {
	await pruneFinishedJobs();
	if (!isRecord(body)) return fail(400, 'Некорректный JSON запроса');
	const folderId =
		typeof body.folderId === 'string' ? parseDriveFolderReference(body.folderId) : null;
	if (!folderId) return fail(400, 'Некорректная ссылка или ID папки Google Drive');
	const volumeId = typeof body.volumeId === 'string' ? body.volumeId.trim() : '';
	if (!volumeId || volumeId.length > 128) return fail(400, 'Не выбран целевой том');
	const rawItems = body.items;
	if (!Array.isArray(rawItems) || rawItems.length === 0) {
		return fail(400, 'Выберите хотя бы один файл для импорта');
	}
	if (rawItems.length > DRIVE_IMPORT_MAX_FILES) {
		return fail(
			400,
			'За один раз можно импортировать не более ' + DRIVE_IMPORT_MAX_FILES + ' файлов'
		);
	}

	const requested: DriveImportRequestItem[] = [];
	const seenFileIds = new Set<string>();
	const seenNumbers = new Set<number>();
	for (const raw of rawItems) {
		if (!isRecord(raw)) return fail(400, 'Некорректные данные файла');
		const fileId = typeof raw.fileId === 'string' ? raw.fileId : '';
		if (!isValidDriveId(fileId)) return fail(400, 'Некорректный ID файла Google Drive');
		const chapterNumber =
			typeof raw.chapterNumber === 'number' && Number.isInteger(raw.chapterNumber)
				? raw.chapterNumber
				: Number.NaN;
		if (
			!Number.isSafeInteger(chapterNumber) ||
			chapterNumber < 0 ||
			chapterNumber > DRIVE_IMPORT_MAX_CHAPTER_NUMBER
		) {
			return fail(400, 'Номер главы должен быть целым неотрицательным числом');
		}
		const action = raw.action === 'create' || raw.action === 'update' ? raw.action : null;
		if (!action) return fail(400, 'Некорректное действие для главы');
		const title = typeof raw.title === 'string' ? raw.title.trim() : '';
		if (title.length > DRIVE_IMPORT_TITLE_MAX) {
			return fail(400, 'Название главы длиннее ' + DRIVE_IMPORT_TITLE_MAX + ' символов');
		}
		if (action === 'create' && !title) return fail(400, 'Название новой главы обязательно');
		if (seenFileIds.has(fileId)) return fail(400, 'Файл выбран несколько раз');
		if (seenNumbers.has(chapterNumber))
			return fail(400, 'Номер главы ' + chapterNumber + ' указан несколько раз');
		seenFileIds.add(fileId);
		seenNumbers.add(chapterNumber);
		requested.push({ fileId, chapterNumber, title, action });
	}

	if (await hasActiveJobForOwner(ownerId)) {
		return fail(409, 'Уже выполняется импорт из Google Drive. Дождитесь его завершения.');
	}
	const [jobCount] = await db.select({ count: sql<number>`count(*)::int` }).from(driveImportJobs);
	if (Number(jobCount?.count ?? 0) >= MAX_STORED_JOBS) {
		return fail(429, 'Слишком много заданий импорта. Повторите позже.');
	}
	if (!getS3Client()) {
		return fail(503, 'R2 не настроен — импорт из Google Drive недоступен');
	}

	const [volume] = await db
		.select({ id: volumes.id, bookId: volumes.bookId })
		.from(volumes)
		.where(eq(volumes.id, volumeId))
		.limit(1);
	if (!volume) return fail(404, 'Том не найден');

	const existingRows = await db
		.select({
			id: chapters.id,
			chapterNumber: chapters.chapterNumber,
			title: chapters.title,
			audioUrl: chapters.audioUrl
		})
		.from(chapters)
		.where(
			and(
				eq(chapters.volumeId, volumeId),
				inArray(
					chapters.chapterNumber,
					requested.map((item) => item.chapterNumber)
				)
			)
		)
		.limit(DRIVE_IMPORT_MAX_FILES);
	const existingByNumber = new Map(existingRows.map((row) => [row.chapterNumber, row]));
	for (const item of requested) {
		const existing = existingByNumber.get(item.chapterNumber);
		if (item.action === 'create' && existing) {
			return fail(
				409,
				'Глава ' + item.chapterNumber + ' уже существует в томе — выберите «заменить аудио»'
			);
		}
		if (item.action === 'update' && !existing) {
			return fail(404, 'Глава ' + item.chapterNumber + ' не найдена в томе');
		}
	}

	const settings = await loadUploadSettings().catch(() => ({ ...DEFAULT_UPLOAD_SETTINGS }));
	const maxBytes = settings.audioMaxBytes;
	let listing: DriveFolderListing;
	try {
		listing = await fetchDriveFolderListing(folderId);
	} catch (error) {
		log.warn('Failed to load Drive folder for import:', error);
		return fail(
			502,
			error instanceof Error ? error.message : 'Не удалось получить список файлов Google Drive'
		);
	}
	const filesById = new Map(listing.files.map((file) => [file.id, file]));
	let totalBytes = 0;
	const jobItems: DriveImportJobItem[] = [];
	for (const item of requested) {
		const file = filesById.get(item.fileId);
		if (!file) return fail(404, 'Файл не найден в папке Google Drive — обновите список');
		if (!isDriveAudioFile(file)) return fail(400, 'Файл «' + file.name + '» не является MP3-аудио');
		if (file.size === null || file.size <= 0) {
			return fail(400, 'Не удалось определить размер файла «' + file.name + '»');
		}
		if (file.size > maxBytes) {
			return fail(
				413,
				'Файл «' +
					file.name +
					'» больше допустимого размера ' +
					Math.round(maxBytes / 1024 / 1024) +
					' МБ'
			);
		}
		totalBytes += file.size;
		if (totalBytes > DRIVE_IMPORT_MAX_TOTAL_BYTES) {
			return fail(413, 'Суммарный размер выбранных файлов превышает 2 ГБ — выберите меньше файлов');
		}
		const existing = existingByNumber.get(item.chapterNumber);
		jobItems.push({
			fileId: item.fileId,
			name: file.name,
			size: file.size,
			chapterNumber: item.chapterNumber,
			title: item.action === 'update' && existing ? existing.title : item.title,
			action: item.action,
			status: 'pending',
			bytesDone: 0,
			error: null,
			chapterId: null
		});
	}

	const jobId = randomUUID();
	try {
		await db.insert(driveImportJobs).values({
			id: jobId,
			ownerId,
			folderId,
			volumeId,
			bookId: volume.bookId,
			status: 'queued',
			error: null,
			maxBytes,
			items: jobItems
		});
	} catch (error) {
		if (isUniqueViolation(error)) {
			return fail(409, 'Уже выполняется импорт из Google Drive. Дождитесь его завершения.');
		}
		throw error;
	}
	kickDriveImportQueue();
	return { ok: true, jobId };
}

export async function getDriveImportJobSnapshot(
	jobId: string,
	ownerId: string
): Promise<DriveImportJobSnapshot | null> {
	await pruneFinishedJobs();
	const [row] = await db
		.select()
		.from(driveImportJobs)
		.where(and(eq(driveImportJobs.id, jobId), eq(driveImportJobs.ownerId, ownerId)))
		.limit(1);
	if (!row) return null;
	const job = toRuntimeJob(row);
	return {
		id: job.id,
		status: job.status,
		folderId: job.folderId,
		volumeId: job.volumeId,
		createdAt: job.createdAt,
		startedAt: job.startedAt,
		finishedAt: job.finishedAt,
		error: job.error,
		totalBytes: job.items.reduce((sum, item) => sum + item.size, 0),
		bytesDone: job.items.reduce((sum, item) => sum + item.bytesDone, 0),
		items: job.items.map((item) => ({ ...item }))
	};
}
