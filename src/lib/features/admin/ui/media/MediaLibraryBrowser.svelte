<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { formatBytes } from '$lib/shared/lib/utils';
	import {
		Check,
		ExternalLink,
		FileAudio,
		FileText,
		Folder,
		HardDrive,
		LayoutGrid,
		List,
		Loader2,
		Pencil,
		RefreshCw,
		Search,
		Sparkles,
		Tag,
		Trash2,
		UploadCloud
	} from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Spinner } from '$lib/shared/ui/spinner';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import TgsSticker from '$lib/features/broadcasts/ui/TgsSticker.svelte';
	import { mediaThumbUrl } from '$lib/features/client';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { cn } from '$lib/shared/lib/utils';
	import type { MediaLibraryFile, MediaType } from '$lib/shared/types';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		mode?: 'pick' | 'manage';
		lockedType?: MediaType | null;
		multiple?: boolean;
		defaultFolder?: string;
		bookId?: string | null;
		volumeId?: string | null;
		isFullAdmin?: boolean;
		deleteAllowed?: boolean;
		onSelect?: (file: MediaLibraryFile) => void;
		onSelectMany?: (files: MediaLibraryFile[]) => void;
	}

	let {
		mode = 'pick',
		lockedType = null,
		multiple = false,
		defaultFolder = '',
		bookId = null,
		volumeId = null,
		isFullAdmin = false,
		deleteAllowed = false,
		onSelect,
		onSelectMany
	}: Props = $props();

	const FOLDER_LABELS: Record<string, string> = {
		books: 'Обложки книг',
		volumes: 'Обложки томов',
		illustrations: 'Иллюстрации',
		home: 'Главная / промо',
		audio: 'Аудио',
		chapters: 'Главы',
		video: 'Видео',
		ads: 'Реклама',
		documents: 'Документы',
		broadcasts: 'Трансляции',
		avatars: 'Аватары',
		library: 'Общее'
	};

	const TYPE_OPTIONS: Array<{ value: MediaType | 'all'; label: string }> = [
		{ value: 'all', label: 'Все типы' },
		{ value: 'image', label: 'Изображения' },
		{ value: 'audio', label: 'Аудио' },
		{ value: 'video', label: 'Видео' },
		{ value: 'document', label: 'Документы' }
	];

	let activeType = $derived<MediaType | 'all'>(lockedType ?? 'all');
	let activeFolder = $state<string>('');
	let search = $state('');
	let unusedOnly = $state(false);
	let viewMode = $derived<'masonry' | 'list'>(
		lockedType && lockedType !== 'image' ? 'list' : 'masonry'
	);

	let files = $state.raw<MediaLibraryFile[]>([]);
	let folders = $state<string[]>([]);
	let total = $state(0);
	let page = $state(1);
	let hasMore = $state(false);
	let needsSync = $state(false);
	let maxBytes = $state(0);

	let loading = $state(false);
	let syncing = $state(false);
	let uploading = $state(false);
	let uploadProgress = $state('');
	let uploadPercent = $state<number | null>(null);
	let uploadBytesLabel = $state('');
	let uploadSpeedLabel = $state('');
	let activeXhrs: XMLHttpRequest[] = [];
	let uploadCancelled = false;
	let error = $state('');
	let dragActive = $state(false);
	let fileInput = $state<HTMLInputElement | null>(null);

	let selectedFilesMap = $state<Record<string, MediaLibraryFile>>({});
	const selectedList = $derived(Object.values(selectedFilesMap));

	// Edit metadata modal
	let editingFile = $state<MediaLibraryFile | null>(null);
	let editOpen = $state(false);
	let editName = $state('');
	let editAlt = $state('');
	let editTags = $state('');
	let editSaving = $state(false);

	// Delete confirm modal
	let deletingFile = $state<MediaLibraryFile | null>(null);
	let deleteConfirmOpen = $state(false);
	let deletePending = $state(false);

	let requestId = 0;
	let searchTimer: ReturnType<typeof setTimeout> | null = null;

	const effectiveUploadType = $derived<MediaType>(
		lockedType ?? (activeType === 'all' ? 'image' : activeType)
	);

	const accept = $derived(
		effectiveUploadType === 'image'
			? 'image/png,image/jpeg,image/webp,image/gif,image/avif'
			: effectiveUploadType === 'audio'
				? 'audio/*,.mp3,.m4a,.ogg,.opus,.wav,.aac'
				: effectiveUploadType === 'video'
					? 'video/*,.webm,.mp4,.mov,.m4v'
					: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.epub'
	);

	onMount(() => {
		void loadFiles(true);
		return () => {
			if (searchTimer) clearTimeout(searchTimer);
		};
	});

	function scheduleSearchReload() {
		if (searchTimer) clearTimeout(searchTimer);
		searchTimer = setTimeout(() => {
			void loadFiles(true);
		}, 250);
	}

	async function loadFiles(reset: boolean) {
		const id = ++requestId;
		const nextPage = reset ? 1 : page + 1;
		if (reset) {
			error = '';
		}
		loading = true;
		try {
			const params = new SvelteURLSearchParams();
			params.set('type', lockedType ?? activeType);
			params.set('page', String(nextPage));
			params.set('limit', viewMode === 'masonry' ? '36' : '40');
			if (activeFolder) params.set('folder', activeFolder);
			if (search.trim()) params.set('q', search.trim());
			if (unusedOnly) params.set('unusedOnly', '1');

			const res = await fetch('/api/admin/r2/files?' + params.toString(), { cache: 'no-store' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? adminStrings.r2LoadListError);
			if (id !== requestId) return;

			const incoming = (payload.files ?? []) as MediaLibraryFile[];
			files = reset
				? incoming
				: [...files, ...incoming.filter((item) => !files.some((prev) => prev.key === item.key))];
			page = payload.page ?? nextPage;
			total = Number(payload.total ?? incoming.length);
			hasMore = Boolean(payload.hasMore);
			needsSync = Boolean(payload.needsSync);
			if (Array.isArray(payload.folders)) folders = payload.folders;
			if (typeof payload.maxBytes === 'number') maxBytes = payload.maxBytes;

			if (reset && needsSync && isFullAdmin && !syncing) {
				void syncWithR2(true);
			}
		} catch (e) {
			if (id === requestId) error = e instanceof Error ? e.message : adminStrings.r2LoadFilesError;
		} finally {
			if (id === requestId) loading = false;
		}
	}

	async function syncWithR2(silent = false) {
		if (syncing) return;
		syncing = true;
		try {
			const res = await fetch('/api/admin/r2/sync', { method: 'POST' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось синхронизировать R2');
			if (!silent) {
				adminToast.success(
					`Синхронизация завершена: +${payload.added ?? 0}, удалено ${payload.removed ?? 0}, всего ${payload.total ?? 0}`
				);
			}
			await loadFiles(true);
		} catch (e) {
			if (!silent) {
				adminToast.error(e instanceof Error ? e.message : 'Ошибка синхронизации с R2');
			}
		} finally {
			syncing = false;
		}
	}

	function detectUploadType(file: File): MediaType {
		if (lockedType) return lockedType;
		if (file.type.startsWith('image/')) return 'image';
		if (file.type.startsWith('audio/')) return 'audio';
		if (file.type.startsWith('video/')) return 'video';
		const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
		if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'].includes(ext)) return 'image';
		if (['mp3', 'm4a', 'ogg', 'opus', 'wav', 'aac'].includes(ext)) return 'audio';
		if (['mp4', 'webm', 'mov', 'm4v'].includes(ext)) return 'video';
		return 'document';
	}

	const MULTIPART_THRESHOLD_BYTES = 8 * 1024 * 1024;
	const MULTIPART_CONCURRENCY = 4;
	const DIRECT_MULTIPART_CONCURRENCY = 6;
	const DIRECT_PROBE_CONNECT_TIMEOUT_MS = 6_000;
	const XHR_REQUEST_TIMEOUT_MS = 120_000;

	function describeUploadHttpError(status: number, payload: { message?: string } | null): string {
		if (payload?.message) return payload.message;
		if (status === 413) {
			return 'Файл превышает лимит размера сервера или прокси (413). Попробуйте обновить страницу или уменьшить файл.';
		}
		if (status === 504 || status === 524) {
			return (
				'Превышено время ожидания ответа от сервера (' +
				status +
				'). Попробуйте повторить загрузку.'
			);
		}
		if (status === 429) {
			return 'Слишком много запросов на загрузку. Подождите минуту и повторите.';
		}
		return `${adminStrings.r2UploadFileError} (HTTP ${status})`;
	}

	function xhrUpload<T>(params: {
		method: 'POST' | 'PUT';
		url: string;
		body: Document | XMLHttpRequestBodyInit;
		contentType?: string;
		onProgress?: (loaded: number, total: number) => void;
	}): Promise<T> {
		return new Promise((resolve, reject) => {
			const xhr = new XMLHttpRequest();
			activeXhrs.push(xhr);
			xhr.open(params.method, params.url, true);
			xhr.withCredentials = true;
			xhr.timeout = XHR_REQUEST_TIMEOUT_MS;
			if (params.contentType) {
				xhr.setRequestHeader('Content-Type', params.contentType);
			}
			xhr.upload.onprogress = (event) => {
				if (event.lengthComputable) {
					params.onProgress?.(event.loaded, event.total);
				}
			};
			xhr.onload = () => {
				activeXhrs = activeXhrs.filter((item) => item !== xhr);
				let payload: { message?: string } | null;
				try {
					payload = xhr.responseText
						? (JSON.parse(xhr.responseText) as { message?: string })
						: null;
				} catch {
					payload = null;
				}
				if (xhr.status >= 200 && xhr.status < 300) {
					resolve(payload as T);
					return;
				}
				const err = new Error(describeUploadHttpError(xhr.status, payload)) as Error & {
					status?: number;
				};
				err.status = xhr.status;
				reject(err);
			};
			xhr.onerror = () => {
				activeXhrs = activeXhrs.filter((item) => item !== xhr);
				reject(new Error('Сетевая ошибка при загрузке файла. Проверьте соединение.'));
			};
			xhr.ontimeout = () => {
				activeXhrs = activeXhrs.filter((item) => item !== xhr);
				reject(new Error('Превышено время ожидания загрузки. Попробуйте ещё раз.'));
			};
			xhr.onabort = () => {
				activeXhrs = activeXhrs.filter((item) => item !== xhr);
				reject(new Error('Загрузка отменена'));
			};
			xhr.send(params.body);
		});
	}

	function xhrDirectUploadPart(params: {
		url: string;
		chunk: Blob;
		partNumber: number;
		connectTimeoutMs?: number;
		onProgress?: (loaded: number) => void;
	}): Promise<{ partNumber: number; etag: string }> {
		return new Promise((resolve, reject) => {
			const xhr = new XMLHttpRequest();
			activeXhrs.push(xhr);
			xhr.open('PUT', params.url, true);
			// Cross-origin presigned R2 URLs must not include site cookies.
			xhr.withCredentials = false;
			xhr.timeout = XHR_REQUEST_TIMEOUT_MS;

			let receivedProgress = false;
			let connectTimer: ReturnType<typeof setTimeout> | null = null;
			const clearConnectTimer = () => {
				if (connectTimer) {
					clearTimeout(connectTimer);
					connectTimer = null;
				}
			};
			if (params.connectTimeoutMs) {
				connectTimer = setTimeout(() => {
					if (!receivedProgress) xhr.abort();
				}, params.connectTimeoutMs);
			}

			xhr.upload.onprogress = (event) => {
				if (event.loaded > 0) {
					receivedProgress = true;
					clearConnectTimer();
				}
				if (event.lengthComputable) {
					params.onProgress?.(event.loaded);
				}
			};
			xhr.onload = () => {
				clearConnectTimer();
				activeXhrs = activeXhrs.filter((item) => item !== xhr);
				if (xhr.status >= 200 && xhr.status < 300) {
					const etag = xhr.getResponseHeader('etag') || xhr.getResponseHeader('ETag');
					if (etag?.trim()) {
						resolve({ partNumber: params.partNumber, etag: etag.trim() });
						return;
					}
					reject(new Error('R2 CORS не открывает заголовок ETag'));
					return;
				}
				reject(new Error(`Direct R2 upload failed (HTTP ${xhr.status})`));
			};
			xhr.onerror = () => {
				clearConnectTimer();
				activeXhrs = activeXhrs.filter((item) => item !== xhr);
				reject(new Error('Прямая загрузка в R2 недоступна'));
			};
			xhr.ontimeout = () => {
				clearConnectTimer();
				activeXhrs = activeXhrs.filter((item) => item !== xhr);
				reject(new Error('Превышено время ожидания прямой загрузки в R2'));
			};
			xhr.onabort = () => {
				clearConnectTimer();
				activeXhrs = activeXhrs.filter((item) => item !== xhr);
				reject(new Error(uploadCancelled ? 'Загрузка отменена' : 'Таймаут подключения к R2'));
			};
			xhr.send(params.chunk);
		});
	}

	async function readHeadBase64(file: File): Promise<string> {
		const slice = await file.slice(0, 64).arrayBuffer();
		const bytes = new Uint8Array(slice);
		let binary = '';
		for (let i = 0; i < bytes.length; i += 1) {
			binary += String.fromCharCode(bytes[i]!);
		}
		return btoa(binary);
	}

	function formatSpeedAndEta(
		loaded: number,
		totalSize: number,
		startedAt: number,
		routeLabel?: string
	): string {
		const elapsedSec = (Date.now() - startedAt) / 1000;
		const suffix = routeLabel ? ` · ${routeLabel}` : '';
		if (elapsedSec < 0.5 || loaded <= 0) return routeLabel ?? '';
		const bytesPerSec = loaded / elapsedSec;
		const mbPerSec = bytesPerSec / (1024 * 1024);
		const speedText =
			mbPerSec >= 1 ? `${mbPerSec.toFixed(1)} МБ/с` : `${Math.round(bytesPerSec / 1024)} КБ/с`;
		const remainingBytes = Math.max(0, totalSize - loaded);
		const etaSec = bytesPerSec > 0 ? Math.ceil(remainingBytes / bytesPerSec) : 0;
		if (etaSec <= 0) return `${speedText}${suffix}`;
		const mins = Math.floor(etaSec / 60);
		const secs = etaSec % 60;
		const etaText = mins > 0 ? `~${mins} м ${secs} с` : `~${secs} с`;
		return `${speedText} · ${etaText}${suffix}`;
	}

	function updateFileProgress(
		loaded: number,
		totalSize: number,
		startedAt: number,
		routeLabel?: string
	) {
		const clamped = Math.min(totalSize, Math.max(0, loaded));
		uploadPercent = totalSize > 0 ? Math.min(99, Math.round((clamped / totalSize) * 100)) : 0;
		uploadBytesLabel = `${formatBytes(clamped)} / ${formatBytes(totalSize)}`;
		uploadSpeedLabel = formatSpeedAndEta(clamped, totalSize, startedAt, routeLabel);
	}

	async function uploadSingleFile(
		file: File,
		uploadType: MediaType,
		folder: string
	): Promise<MediaLibraryFile> {
		const startedAt = Date.now();
		const form = new FormData();
		form.set('type', uploadType);
		form.set('folder', folder);
		form.set('file', file);
		if (bookId) form.set('bookId', bookId);
		if (volumeId) form.set('volumeId', volumeId);

		const payload = await xhrUpload<{ file: MediaLibraryFile }>({
			method: 'POST',
			url: '/api/admin/r2/files',
			body: form,
			onProgress: (loaded, totalSize) =>
				updateFileProgress(loaded, totalSize || file.size, startedAt)
		});
		return payload.file;
	}

	async function uploadMultipartFile(
		file: File,
		uploadType: Exclude<MediaType, 'image'>,
		folder: string
	): Promise<MediaLibraryFile> {
		const startedAt = Date.now();
		const headBase64 = await readHeadBase64(file);
		const initRes = await fetch('/api/admin/r2/files/multipart', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				action: 'init',
				type: uploadType,
				folder,
				originalName: file.name,
				totalSize: file.size,
				headBase64
			})
		});
		const initPayload = (await initRes.json().catch(() => null)) as {
			mode?: 'single' | 'multipart';
			uploadId?: string;
			key?: string;
			contentType?: string;
			folder?: string;
			partSize?: number;
			directPartUrls?: string[] | null;
			message?: string;
		} | null;
		if (!initRes.ok) {
			throw new Error(describeUploadHttpError(initRes.status, initPayload));
		}
		if (initPayload?.mode === 'single') {
			return uploadSingleFile(file, uploadType, folder);
		}
		if (!initPayload?.uploadId || !initPayload.key || !initPayload.partSize) {
			throw new Error('Сервер не вернул параметры чанковой загрузки');
		}

		const { uploadId, key, partSize, contentType } = initPayload;
		const resolvedFolder = initPayload.folder ?? folder;
		const totalParts = Math.ceil(file.size / partSize);
		const directPartUrls =
			Array.isArray(initPayload.directPartUrls) && initPayload.directPartUrls.length === totalParts
				? initPayload.directPartUrls
				: null;
		const completedParts: Array<{ partNumber: number; etag: string }> = [];
		const partLoadedBytes = new Array<number>(totalParts).fill(0);
		let useDirect = false;
		let nextPartNumber = 1;
		let firstError: unknown = null;

		const reportAggregateProgress = () => {
			let sum = 0;
			for (let i = 0; i < partLoadedBytes.length; i += 1) {
				sum += partLoadedBytes[i]!;
			}
			updateFileProgress(sum, file.size, startedAt, useDirect ? 'R2 напрямую' : 'через сервер');
		};

		const uploadPartViaProxy = (partNumber: number, chunk: Blob) => {
			const query = new URLSearchParams({
				uploadId,
				key,
				partNumber: String(partNumber)
			});
			return xhrUpload<{ partNumber: number; etag: string }>({
				method: 'PUT',
				url: `/api/admin/r2/files/multipart?${query.toString()}`,
				body: chunk,
				contentType: 'application/octet-stream',
				onProgress: (loaded) => {
					partLoadedBytes[partNumber - 1] = Math.min(chunk.size, loaded);
					reportAggregateProgress();
				}
			});
		};

		const worker = async () => {
			while (!firstError && !uploadCancelled) {
				const partNumber = nextPartNumber;
				if (partNumber > totalParts) return;
				nextPartNumber += 1;

				const start = (partNumber - 1) * partSize;
				const end = Math.min(file.size, start + partSize);
				const chunk = file.slice(start, end);
				const directUrl = useDirect && directPartUrls ? directPartUrls[partNumber - 1] : null;

				let partResult: { partNumber: number; etag: string } | null = null;
				let lastError: unknown = null;
				for (let attempt = 1; attempt <= 3; attempt += 1) {
					if (uploadCancelled || firstError) return;
					partLoadedBytes[partNumber - 1] = 0;
					try {
						if (directUrl && attempt < 3) {
							partResult = await xhrDirectUploadPart({
								url: directUrl,
								chunk,
								partNumber,
								onProgress: (loaded) => {
									partLoadedBytes[partNumber - 1] = Math.min(chunk.size, loaded);
									reportAggregateProgress();
								}
							});
						} else {
							partResult = await uploadPartViaProxy(partNumber, chunk);
						}
						break;
					} catch (e) {
						lastError = e;
						const status = (e as { status?: number })?.status;
						if (
							uploadCancelled ||
							firstError ||
							(status && status >= 400 && status < 500 && status !== 429)
						) {
							firstError = e;
							for (const xhr of activeXhrs) xhr.abort();
							return;
						}
						if (attempt < 3) {
							await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
						}
					}
				}
				if (!partResult) {
					firstError = lastError ?? new Error(adminStrings.r2UploadFileError);
					for (const xhr of activeXhrs) xhr.abort();
					return;
				}
				partLoadedBytes[partNumber - 1] = chunk.size;
				completedParts.push(partResult);
				reportAggregateProgress();
			}
		};

		try {
			// Probe part 1 directly to R2 first: if CORS is configured and R2 is
			// reachable, upload all remaining parts directly at full uplink speed;
			// otherwise transparently fall back to the same-origin proxy.
			if (directPartUrls && !uploadCancelled) {
				const probeChunk = file.slice(0, Math.min(file.size, partSize));
				try {
					const probeResult = await xhrDirectUploadPart({
						url: directPartUrls[0]!,
						chunk: probeChunk,
						partNumber: 1,
						connectTimeoutMs: DIRECT_PROBE_CONNECT_TIMEOUT_MS,
						onProgress: (loaded) => {
							partLoadedBytes[0] = Math.min(probeChunk.size, loaded);
							updateFileProgress(partLoadedBytes[0]!, file.size, startedAt, 'R2 напрямую');
						}
					});
					useDirect = true;
					partLoadedBytes[0] = probeChunk.size;
					completedParts.push(probeResult);
					nextPartNumber = 2;
					reportAggregateProgress();
				} catch {
					if (uploadCancelled) throw new Error('Загрузка отменена');
					useDirect = false;
					partLoadedBytes[0] = 0;
					nextPartNumber = 1;
				}
			}

			const remainingParts = totalParts - nextPartNumber + 1;
			if (remainingParts > 0) {
				const concurrency = useDirect ? DIRECT_MULTIPART_CONCURRENCY : MULTIPART_CONCURRENCY;
				const workers = Array.from({ length: Math.min(concurrency, remainingParts) }, () =>
					worker()
				);
				await Promise.all(workers);
			}

			if (uploadCancelled) throw new Error('Загрузка отменена');
			if (firstError) throw firstError;

			uploadPercent = 99;
			const completeRes = await fetch('/api/admin/r2/files/multipart', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					action: 'complete',
					uploadId,
					key,
					type: uploadType,
					folder: resolvedFolder,
					originalName: file.name,
					contentType,
					totalSize: file.size,
					parts: completedParts,
					bookId: bookId || null,
					volumeId: volumeId || null
				})
			});
			const completePayload = (await completeRes.json().catch(() => null)) as {
				file?: MediaLibraryFile;
				message?: string;
			} | null;
			if (!completeRes.ok || !completePayload?.file) {
				throw new Error(describeUploadHttpError(completeRes.status, completePayload));
			}
			return completePayload.file;
		} catch (e) {
			void fetch('/api/admin/r2/files/multipart', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action: 'abort', uploadId, key })
			}).catch(() => {});
			throw e;
		}
	}

	function cancelActiveUpload(event: MouseEvent) {
		event.stopPropagation();
		uploadCancelled = true;
		for (const xhr of activeXhrs) xhr.abort();
	}

	async function uploadFiles(fileList: FileList | File[]) {
		const queue = Array.from(fileList).filter((f) => f && f.size > 0);
		if (!queue.length || uploading) return;
		uploading = true;
		uploadCancelled = false;
		uploadPercent = 0;
		uploadBytesLabel = '';
		error = '';
		const uploadedBatch: MediaLibraryFile[] = [];

		try {
			for (let idx = 0; idx < queue.length; idx++) {
				const file = queue[idx]!;
				uploadProgress =
					queue.length > 1 ? `Загрузка ${idx + 1} из ${queue.length}: ${file.name}` : file.name;
				uploadPercent = 0;
				uploadBytesLabel = `0 МБ / ${formatBytes(file.size)}`;
				const uploadType = detectUploadType(file);
				const folder =
					defaultFolder ||
					activeFolder ||
					(uploadType === 'image'
						? 'library'
						: uploadType === 'audio'
							? 'audio'
							: uploadType === 'video'
								? 'video'
								: 'documents');

				const uploaded =
					uploadType !== 'image' && file.size > MULTIPART_THRESHOLD_BYTES
						? await uploadMultipartFile(file, uploadType, folder)
						: await uploadSingleFile(file, uploadType, folder);

				uploadPercent = 100;
				files = [uploaded, ...files.filter((item) => item.key !== uploaded.key)];
				uploadedBatch.push(uploaded);
				if (uploaded.deduplicated) {
					adminToast.success(
						`Файл «${uploaded.name}» уже есть в библиотеке — использована существующая копия`
					);
				}
			}

			if (mode === 'pick' && uploadedBatch.length > 0) {
				if (multiple) {
					const nextMap = { ...selectedFilesMap };
					for (const item of uploadedBatch) nextMap[item.key] = item;
					selectedFilesMap = nextMap;
					if (onSelectMany) {
						onSelectMany(uploadedBatch);
					}
				} else {
					onSelect?.(uploadedBatch[0]!);
				}
			} else if (mode === 'manage') {
				total += uploadedBatch.filter((f) => !f.deduplicated).length;
				adminToast.success(
					uploadedBatch.length === 1
						? `Загружен: ${uploadedBatch[0]?.name}`
						: `Загружено файлов: ${uploadedBatch.length}`
				);
			}
		} catch (e) {
			error = e instanceof Error ? e.message : adminStrings.r2UploadFileError;
		} finally {
			uploading = false;
			uploadProgress = '';
			uploadPercent = null;
			uploadBytesLabel = '';
			uploadSpeedLabel = '';
			activeXhrs = [];
			uploadCancelled = false;
			if (fileInput) fileInput.value = '';
		}
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		dragActive = false;
		if (event.dataTransfer?.files?.length) {
			void uploadFiles(event.dataTransfer.files);
		}
	}

	let previewFile = $state<MediaLibraryFile | null>(null);
	let previewOpen = $state(false);

	function openPreview(file: MediaLibraryFile) {
		previewFile = file;
		previewOpen = true;
	}

	function isPdfFile(file: MediaLibraryFile): boolean {
		return (
			file.mimeType === 'application/pdf' ||
			file.name.toLowerCase().endsWith('.pdf') ||
			file.key.toLowerCase().endsWith('.pdf')
		);
	}

	function isTgsFile(file: MediaLibraryFile): boolean {
		return (
			file.name.toLowerCase().endsWith('.tgs') ||
			file.key.toLowerCase().endsWith('.tgs') ||
			file.mimeType === 'application/x-tgsticker'
		);
	}

	function isGifImageFile(file: MediaLibraryFile): boolean {
		return file.type === 'image' && /\.gif$/i.test(file.name);
	}

	function handleCardClick(file: MediaLibraryFile) {
		if (mode === 'manage') {
			openPreview(file);
			return;
		}
		if (multiple) {
			const nextMap = { ...selectedFilesMap };
			if (nextMap[file.key]) delete nextMap[file.key];
			else nextMap[file.key] = file;
			selectedFilesMap = nextMap;
			return;
		}
		onSelect?.(file);
	}

	function openEdit(file: MediaLibraryFile, event?: MouseEvent) {
		event?.stopPropagation();
		editingFile = file;
		editName = file.name;
		editAlt = file.alt ?? '';
		editTags = (file.tags ?? []).join(', ');
		editOpen = true;
	}

	async function saveMetadata(event: SubmitEvent) {
		event.preventDefault();
		if (!editingFile?.id || editSaving) return;
		editSaving = true;
		try {
			const res = await fetch(`/api/admin/r2/files/${editingFile.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					originalName: editName.trim(),
					alt: editAlt.trim() || null,
					tags: editTags
				})
			});
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось обновить метаданные');
			const updated = payload.file as MediaLibraryFile;
			files = files.map((f) => (f.id === updated.id ? updated : f));
			editOpen = false;
			adminToast.success('Метаданные обновлены');
		} catch (e) {
			adminToast.error(e instanceof Error ? e.message : 'Ошибка сохранения');
		} finally {
			editSaving = false;
		}
	}

	function askDelete(file: MediaLibraryFile, event?: MouseEvent) {
		event?.stopPropagation();
		deletingFile = file;
		deleteConfirmOpen = true;
	}

	async function confirmDelete() {
		if (!deletingFile?.id || deletePending) return;
		deletePending = true;
		try {
			const res = await fetch(`/api/admin/r2/files/${deletingFile.id}`, { method: 'DELETE' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось удалить файл');
			files = files.filter((f) => f.id !== deletingFile?.id);
			total = Math.max(0, total - 1);
			deleteConfirmOpen = false;
			adminToast.success('Файл удалён');
		} catch (e) {
			adminToast.error(e instanceof Error ? e.message : 'Ошибка удаления');
			deleteConfirmOpen = false;
		} finally {
			deletePending = false;
		}
	}

	function formatDate(value: string | null | undefined): string {
		if (!value) return '';
		return new Date(value).toLocaleDateString('ru-RU', {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
	}

	function folderLabel(folder: string | undefined): string {
		if (!folder) return 'Общее';
		return FOLDER_LABELS[folder] ?? folder;
	}

	export function resetSelection() {
		selectedFilesMap = {};
	}
</script>

<div class="space-y-4">
	<!-- Upload dropzone -->
	<button
		type="button"
		class={cn(
			'flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 text-center transition',
			mode === 'pick' ? 'py-3' : 'py-5',
			dragActive
				? 'border-primary bg-primary/10'
				: 'border-border/70 bg-muted/20 hover:border-primary/50 hover:bg-muted/40'
		)}
		onclick={() => fileInput?.click()}
		ondragover={(event) => {
			event.preventDefault();
			dragActive = true;
		}}
		ondragleave={() => (dragActive = false)}
		ondrop={handleDrop}
		disabled={uploading}
	>
		{#if uploading}
			<Loader2 class="h-6 w-6 animate-spin text-primary" />
			<span class="text-sm font-medium">{uploadProgress || adminStrings.r2UploadingProgress}</span>
			{#if uploadPercent !== null}
				<div class="mt-1 w-full max-w-xs space-y-1">
					<div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
						<div
							class="h-full bg-primary transition-[width] duration-150"
							style="width: {uploadPercent}%"
						></div>
					</div>
					<div class="flex items-center justify-between text-[11px] text-muted-foreground">
						<span>{uploadBytesLabel}</span>
						<span class="font-mono">{uploadPercent}%</span>
					</div>
					{#if uploadSpeedLabel}
						<div class="text-[11px] text-muted-foreground">{uploadSpeedLabel}</div>
					{/if}
				</div>
			{/if}
		{:else}
			<UploadCloud class="h-6 w-6 text-primary" />
			<span class="text-sm font-medium">
				Перетащите {multiple || mode === 'manage' ? 'один или несколько файлов' : 'файл'} или выберите
				на диске
			</span>
			<span class="text-[11px] text-muted-foreground">
				Папка: <strong>{folderLabel(defaultFolder || activeFolder || 'по типу')}</strong> · SHA-256
				защита от дубликатов
				{#if maxBytes}· до {formatBytes(maxBytes)}{/if}
			</span>
		{/if}
	</button>
	{#if uploading}
		<div class="flex justify-center">
			<Button type="button" size="sm" variant="outline" onclick={cancelActiveUpload}>
				Отменить загрузку
			</Button>
		</div>
	{/if}
	<input
		bind:this={fileInput}
		type="file"
		class="hidden"
		multiple={multiple || mode === 'manage'}
		accept={mode === 'manage' && activeType === 'all' ? undefined : accept}
		onchange={(event) => {
			if (event.currentTarget.files?.length) void uploadFiles(event.currentTarget.files);
		}}
	/>

	{#if error}
		<p
			class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
		>
			{error}
		</p>
	{/if}

	<!-- Toolbar: search, filters, view toggle, R2 sync -->
	<div class="flex flex-wrap items-center gap-2">
		<div class="relative min-w-50 flex-1">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				class="h-8 pl-8 text-xs"
				placeholder="Поиск по имени, тегам, alt или ключу…"
				bind:value={search}
				oninput={scheduleSearchReload}
			/>
		</div>

		{#if !lockedType}
			<select
				class="h-8 rounded-md border border-input bg-background px-2 text-xs"
				aria-label="Фильтр по типу файла"
				bind:value={activeType}
				onchange={() => {
					if (activeType !== 'all' && activeType !== 'image') viewMode = 'list';
					void loadFiles(true);
				}}
			>
				{#each TYPE_OPTIONS as opt (opt.value)}
					<option value={opt.value}>{opt.label}</option>
				{/each}
			</select>
		{/if}

		<select
			class="h-8 rounded-md border border-input bg-background px-2 text-xs"
			aria-label="Фильтр по папке"
			bind:value={activeFolder}
			onchange={() => void loadFiles(true)}
		>
			<option value="">Все папки</option>
			{#each folders as f (f)}
				<option value={f}>{folderLabel(f)} ({f}/)</option>
			{/each}
		</select>

		<Button
			type="button"
			variant={unusedOnly ? 'default' : 'outline'}
			size="sm"
			class="h-8 text-xs"
			onclick={() => {
				unusedOnly = !unusedOnly;
				void loadFiles(true);
			}}
		>
			Неиспользуемые
		</Button>

		<div class="flex items-center overflow-hidden rounded-md border border-input">
			<Button
				type="button"
				variant={viewMode === 'masonry' ? 'secondary' : 'ghost'}
				size="icon-xs"
				class="h-8 w-8 rounded-none"
				title="Коллаж (Masonry)"
				onclick={() => (viewMode = 'masonry')}
			>
				<LayoutGrid class="h-3.5 w-3.5" />
			</Button>
			<Button
				type="button"
				variant={viewMode === 'list' ? 'secondary' : 'ghost'}
				size="icon-xs"
				class="h-8 w-8 rounded-none"
				title="Список"
				onclick={() => (viewMode = 'list')}
			>
				<List class="h-3.5 w-3.5" />
			</Button>
		</div>

		{#if isFullAdmin}
			<Button
				type="button"
				variant="outline"
				size="sm"
				class="h-8 gap-1.5 text-xs"
				disabled={syncing}
				onclick={() => void syncWithR2(false)}
				title="Проиндексировать объекты R2 в базу данных"
			>
				<RefreshCw class={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
				<span class="hidden sm:inline">{syncing ? 'Синхронизация…' : 'Синхронизировать R2'}</span>
			</Button>
		{/if}
	</div>

	<!-- Stats strip -->
	<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
		<span>Найдено файлов: <strong class="text-foreground">{total}</strong></span>
		{#if defaultFolder}
			<span
				>Контекст загрузки: <code class="rounded bg-muted px-1 py-0.5 text-[11px]"
					>{defaultFolder}/</code
				></span
			>
		{/if}
	</div>

	<!-- Browser container -->
	<div
		class={cn('rounded-xl border border-border/50 p-3', mode === 'pick' ? 'min-h-48' : 'min-h-64')}
	>
		{#if loading && files.length === 0}
			<div
				class="flex flex-col items-center justify-center gap-2 p-12 text-xs text-muted-foreground"
			>
				<Spinner size="lg" label={adminStrings.r2LoadingFiles} showLabel class="flex-col gap-2" />
			</div>
		{:else if files.length === 0}
			<div class="flex flex-col items-center justify-center gap-2 p-12 text-center">
				<HardDrive class="h-8 w-8 text-muted-foreground/50" />
				<p class="text-sm font-medium">{adminStrings.r2FilesNotFound}</p>
				<p class="text-xs text-muted-foreground">
					{needsSync
						? 'Каталог ещё пуст. Нажмите «Синхронизировать R2», чтобы проиндексировать существующие файлы.'
						: search
							? adminStrings.r2TryOtherQuery
							: adminStrings.r2UploadFirstFile}
				</p>
			</div>
		{:else if viewMode === 'masonry'}
			<div class="columns-2 gap-3 sm:columns-3 lg:columns-4">
				{#each files as file (file.key)}
					{@const isSelected = Boolean(selectedFilesMap[file.key])}
					{@const usageCount = file.usedIn?.length ?? 0}
					{@const ratio = file.width && file.height ? `${file.width} / ${file.height}` : undefined}
					<div
						class={cn(
							'group relative mb-3 break-inside-avoid overflow-hidden rounded-xl border bg-muted/20 transition',
							isSelected
								? 'border-primary ring-2 ring-primary/40'
								: 'border-border/60 hover:border-primary/50'
						)}
					>
						<button
							type="button"
							class="block w-full text-left"
							onclick={() => handleCardClick(file)}
						>
							{#if file.type === 'image' && !isGifImageFile(file)}
								<div
									class="relative w-full overflow-hidden bg-muted/40"
									style={ratio ? `aspect-ratio: ${ratio};` : 'aspect-ratio: 4 / 3;'}
								>
									<BlurhashImage
										src={mediaThumbUrl(file.url, 480, 'webp') ?? file.url}
										blurhash={file.blurhash}
										alt={file.alt || file.name}
										class="absolute inset-0 h-full w-full"
										loading="lazy"
									/>
								</div>
							{:else if file.type === 'image'}
								<div
									class="relative w-full overflow-hidden bg-muted/40"
									style={ratio ? `aspect-ratio: ${ratio};` : 'aspect-ratio: 4 / 3;'}
								>
									<img
										src={file.url}
										alt={file.alt || file.name}
										class="absolute inset-0 h-full w-full object-contain"
										loading="lazy"
									/>
									<span
										class="absolute bottom-2 left-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow backdrop-blur"
										>GIF</span
									>
								</div>
							{:else if file.type === 'video'}
								<div
									class="relative w-full overflow-hidden bg-black/40"
									style={ratio ? `aspect-ratio: ${ratio};` : 'aspect-ratio: 4 / 3;'}
								>
									<video
										src={file.url}
										class="absolute inset-0 h-full w-full object-contain"
										autoplay
										loop
										muted
										playsinline
										preload="metadata"
										aria-label={file.name}
									></video>
									<span
										class="absolute bottom-2 left-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow backdrop-blur"
										>{file.folder === 'broadcasts' ? 'GIF / стикер' : 'Видео'}</span
									>
								</div>
							{:else if isTgsFile(file)}
								<div
									class="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-muted/40 p-2"
								>
									<TgsSticker src={file.url} class="h-full w-full" label={file.name} />
									<span
										class="absolute bottom-2 left-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow backdrop-blur"
										>TGS-стикер</span
									>
								</div>
							{:else}
								<div class="flex h-28 flex-col items-center justify-center gap-1.5 bg-muted/30 p-3">
									{#if file.type === 'audio'}
										<FileAudio class="h-7 w-7 text-primary" />
									{:else}
										<FileText class="h-7 w-7 text-primary" />
									{/if}
									<span class="line-clamp-2 text-center text-[11px] font-medium">{file.name}</span>
								</div>
							{/if}

							<!-- Caption & badges -->
							<div class="space-y-1 p-2">
								<p class="truncate text-xs font-medium">{file.name}</p>
								<div class="flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
									<span class="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5">
										<Folder class="h-2.5 w-2.5" />
										{file.folder ?? 'library'}
									</span>
									<span>{formatBytes(file.size)}</span>
									{#if file.width && file.height}
										<span>{file.width}×{file.height}</span>
									{/if}
								</div>
								{#if file.tags?.length}
									<div class="flex flex-wrap gap-1 pt-0.5">
										{#each file.tags.slice(0, 3) as tag (tag)}
											<Badge variant="secondary" class="h-4 px-1.5 text-[9px]">
												<Tag class="mr-0.5 h-2.5 w-2.5" />
												{tag}
											</Badge>
										{/each}
									</div>
								{/if}
							</div>
						</button>

						<!-- Top corner status / actions -->
						<div class="absolute top-2 right-2 left-2 flex items-start justify-between gap-1">
							{#if usageCount > 0}
								<Badge class="bg-background/85 text-[10px] text-foreground backdrop-blur">
									<Sparkles class="mr-0.5 h-2.5 w-2.5 text-success-500" />
									{usageCount}
								</Badge>
							{:else}
								<Badge variant="outline" class="bg-background/80 text-[10px] backdrop-blur">
									Свободен
								</Badge>
							{/if}

							<div class="flex items-center gap-1">
								{#if multiple && isSelected}
									<span
										class="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow"
									>
										<Check class="h-3.5 w-3.5" />
									</span>
								{/if}
								{#if file.id}
									<button
										type="button"
										class="flex h-6 w-6 items-center justify-center rounded-md bg-background/85 text-foreground opacity-0 shadow backdrop-blur transition group-hover:opacity-100 hover:bg-background"
										title="Редактировать метаданные"
										onclick={(e) => openEdit(file, e)}
									>
										<Pencil class="h-3 w-3" />
									</button>
									{#if mode === 'manage' && isFullAdmin && usageCount === 0}
										<button
											type="button"
											class="hover:text-destructive-foreground flex h-6 w-6 items-center justify-center rounded-md bg-background/85 text-destructive opacity-0 shadow backdrop-blur transition group-hover:opacity-100 hover:bg-destructive"
											title={deleteAllowed
												? 'Удалить файл'
												: 'Удаление из R2 отключено в этой среде'}
											onclick={(e) => askDelete(file, e)}
										>
											<Trash2 class="h-3 w-3" />
										</button>
									{/if}
								{/if}
							</div>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<ul class="divide-y divide-border/40">
				{#each files as file (file.key)}
					{@const isSelected = Boolean(selectedFilesMap[file.key])}
					{@const usageCount = file.usedIn?.length ?? 0}
					<li class="flex items-center gap-2 py-2 first:pt-0 last:pb-0">
						<button
							type="button"
							class={cn(
								'flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-muted/40',
								isSelected && 'bg-primary/10'
							)}
							onclick={() => handleCardClick(file)}
						>
							<span
								class="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/50 bg-muted/40"
							>
								{#if file.type === 'image' && !isGifImageFile(file)}
									<img
										src={mediaThumbUrl(file.url, 320, 'webp') ?? file.url}
										alt={file.alt || ''}
										class="h-full w-full object-cover"
										loading="lazy"
									/>
								{:else if file.type === 'image'}
									<img
										src={file.url}
										alt={file.alt || ''}
										class="h-full w-full object-contain"
										loading="lazy"
									/>
								{:else if file.type === 'video'}
									<video
										src={file.url}
										class="h-full w-full object-cover"
										autoplay
										loop
										muted
										playsinline
										preload="metadata"
										aria-label={file.name}
									></video>
								{:else if isTgsFile(file)}
									<TgsSticker src={file.url} class="h-full w-full" label={file.name} />
								{:else if file.type === 'audio'}
									<FileAudio class="h-5 w-5 text-primary" />
								{:else}
									<FileText class="h-5 w-5 text-primary" />
								{/if}
							</span>
							<span class="min-w-0 flex-1">
								<span class="flex items-center gap-1.5 text-xs font-medium">
									<span class="truncate">{file.name}</span>
									{#if usageCount > 0}
										<Badge variant="secondary" class="h-4 px-1.5 text-[10px]">
											исп. {usageCount}
										</Badge>
									{/if}
								</span>
								<span class="block truncate font-mono text-[10px] text-muted-foreground"
									>{file.key}</span
								>
								<span class="mt-0.5 block text-[10px] text-muted-foreground">
									{formatBytes(file.size)}
									{#if file.width && file.height}· {file.width}×{file.height}{/if}
									{#if file.lastModified}· {formatDate(file.lastModified)}{/if}
								</span>
							</span>
							{#if multiple && isSelected}
								<Check class="h-4 w-4 shrink-0 text-primary" />
							{/if}
						</button>
						{#if file.id}
							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								title="Редактировать"
								onclick={(e) => openEdit(file, e)}
							>
								<Pencil class="h-3.5 w-3.5" />
							</Button>
							{#if mode === 'manage' && isFullAdmin && usageCount === 0}
								<Button
									type="button"
									variant="ghost"
									size="icon-xs"
									class="text-destructive hover:text-destructive"
									title="Удалить"
									onclick={(e) => askDelete(file, e)}
								>
									<Trash2 class="h-3.5 w-3.5" />
								</Button>
							{/if}
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if hasMore}
			<div class="mt-3 border-t border-border/40 pt-3">
				<Button
					type="button"
					variant="ghost"
					size="sm"
					class="w-full text-xs"
					onclick={() => void loadFiles(false)}
					disabled={loading}
				>
					{loading ? adminStrings.r2LoadingMore : adminStrings.r2ShowMoreFiles}
				</Button>
			</div>
		{/if}
	</div>

	{#if mode === 'pick' && multiple}
		<div
			class="sticky bottom-0 z-10 -mx-1 flex items-center justify-between gap-2 border-t border-border/50 bg-popover/95 px-1 pt-3 pb-1 backdrop-blur"
		>
			<p class="text-xs text-muted-foreground">
				{adminStrings.r2SelectedCountPrefix}{selectedList.length}
			</p>
			<div class="flex items-center gap-2">
				{#if selectedList.length > 0}
					<Button type="button" variant="ghost" size="sm" onclick={resetSelection}>Сбросить</Button>
				{/if}
				<Button
					type="button"
					size="sm"
					disabled={selectedList.length === 0}
					onclick={() => {
						onSelectMany?.(selectedList);
						resetSelection();
					}}
				>
					{adminStrings.r2AddSelectedBtn}
				</Button>
			</div>
		</div>
	{/if}
</div>

<BaseModal
	bind:open={previewOpen}
	title={previewFile?.name ?? 'Предпросмотр файла'}
	description={previewFile?.key ?? ''}
	widthClass="sm:max-w-3xl"
>
	{#if previewFile}
		<div class="space-y-4">
			{#if previewFile.type === 'image'}
				<div
					class="flex items-center justify-center rounded-xl border border-border/50 bg-muted/30 p-2"
				>
					<img
						src={previewFile.url}
						alt={previewFile.alt || previewFile.name}
						class="max-h-[65dvh] w-auto max-w-full rounded-lg object-contain"
					/>
				</div>
			{:else if previewFile.type === 'audio'}
				<div
					class="flex flex-col items-center gap-3 rounded-xl border border-border/50 bg-muted/30 p-6"
				>
					<FileAudio class="h-10 w-10 text-primary" />
					<p class="max-w-full truncate text-sm font-medium">{previewFile.name}</p>
					<audio controls src={previewFile.url} preload="metadata" class="w-full"></audio>
				</div>
			{:else if previewFile.type === 'video'}
				<div class="overflow-hidden rounded-xl border border-border/50 bg-black">
					<!-- svelte-ignore a11y_media_has_caption -->
					<video
						controls
						src={previewFile.url}
						preload="metadata"
						class="mx-auto max-h-[65dvh] w-full"
					></video>
				</div>
			{:else if isTgsFile(previewFile)}
				<div
					class="flex items-center justify-center rounded-xl border border-border/50 bg-muted/30 p-4"
				>
					<TgsSticker src={previewFile.url} class="h-[55dvh] w-full" label={previewFile.name} />
				</div>
			{:else if isPdfFile(previewFile)}
				<iframe
					src={previewFile.url}
					title={previewFile.name}
					class="h-[60dvh] w-full rounded-xl border border-border/60 bg-background"
				></iframe>
			{:else}
				<div
					class="flex flex-col items-center gap-2 rounded-xl border border-border/50 bg-muted/30 p-8 text-center"
				>
					<FileText class="h-10 w-10 text-muted-foreground" />
					<p class="max-w-full truncate text-sm font-medium">{previewFile.name}</p>
					<p class="text-xs text-muted-foreground">
						{previewFile.mimeType || 'Файл'} · {formatBytes(previewFile.size)}
					</p>
				</div>
			{/if}

			<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
				<div class="flex flex-wrap items-center gap-2">
					<span>{formatBytes(previewFile.size)}</span>
					{#if previewFile.width && previewFile.height}
						<span>· {previewFile.width}×{previewFile.height}</span>
					{/if}
					{#if previewFile.folder}
						<span>· {folderLabel(previewFile.folder)}</span>
					{/if}
					{#if previewFile.lastModified}
						<span>· {formatDate(previewFile.lastModified)}</span>
					{/if}
				</div>
				<div class="flex flex-wrap items-center gap-2">
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
					<Button
						variant="outline"
						size="sm"
						class="gap-1.5"
						href={previewFile.url}
						target="_blank"
						rel="noopener noreferrer"
					>
						<ExternalLink class="h-3.5 w-3.5" />
						Открыть
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						class="gap-1.5"
						onclick={() => {
							const file = previewFile;
							previewOpen = false;
							if (file) openEdit(file);
						}}
					>
						<Pencil class="h-3.5 w-3.5" />
						Метаданные
					</Button>
					<Button type="button" size="sm" onclick={() => (previewOpen = false)}>Закрыть</Button>
				</div>
			</div>
		</div>
	{/if}
</BaseModal>

<BaseModal
	bind:open={editOpen}
	title="Метаданные медиафайла"
	description={editingFile?.key ?? ''}
	widthClass="sm:max-w-lg"
>
	{#if editingFile}
		<form class="space-y-3" onsubmit={saveMetadata}>
			<div class="space-y-1">
				<Label for="media-edit-name" class="text-xs">Название файла</Label>
				<Input id="media-edit-name" bind:value={editName} maxlength={255} required />
			</div>
			<div class="space-y-1">
				<Label for="media-edit-alt" class="text-xs">Описание / Alt-текст</Label>
				<Input
					id="media-edit-alt"
					bind:value={editAlt}
					maxlength={500}
					placeholder="Описание для поиска и доступности"
				/>
			</div>
			<div class="space-y-1">
				<Label for="media-edit-tags" class="text-xs">Теги (через запятую)</Label>
				<Input id="media-edit-tags" bind:value={editTags} placeholder="обложка, том 3, арт" />
			</div>
			{#if editingFile.usedIn?.length}
				<div class="rounded-lg border border-border/50 bg-muted/20 p-2.5">
					<p class="text-xs font-medium">Где используется ({editingFile.usedIn.length}):</p>
					<ul class="mt-1 max-h-28 space-y-1 overflow-y-auto text-[11px] text-muted-foreground">
						{#each editingFile.usedIn as usage (usage.kind + ':' + usage.id + ':' + usage.label)}
							<li>• {usage.label}</li>
						{/each}
					</ul>
				</div>
			{:else}
				<p class="text-[11px] text-muted-foreground">
					Файл сейчас не привязан ни к одному объекту контента или настройки.
				</p>
			{/if}
			<div class="flex justify-end gap-2 pt-2">
				<Button type="button" variant="outline" onclick={() => (editOpen = false)}>Отмена</Button>
				<Button type="submit" disabled={editSaving}>
					{editSaving ? 'Сохранение…' : 'Сохранить'}
				</Button>
			</div>
		</form>
	{/if}
</BaseModal>

<ConfirmModal
	bind:open={deleteConfirmOpen}
	title="Удалить файл из хранилища?"
	description={deletingFile
		? `Файл «${deletingFile.name}» (${deletingFile.key}) будет удалён без возможности восстановления.`
		: ''}
	confirmLabel={deletePending ? 'Удаление…' : 'Удалить'}
	cancelLabel="Отмена"
	destructive={true}
	onConfirm={confirmDelete}
	onCancel={() => {
		if (!deletePending) deleteConfirmOpen = false;
	}}
/>
