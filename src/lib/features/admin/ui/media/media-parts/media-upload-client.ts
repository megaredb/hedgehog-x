import { adminStrings } from '$lib/shared/constants';
import type { MediaLibraryFile, MediaType } from '$lib/shared/types';
import { describeUploadHttpError } from './media-library';

export const MULTIPART_THRESHOLD_BYTES = 8 * 1024 * 1024;
export const MULTIPART_CONCURRENCY = 4;
export const DIRECT_MULTIPART_CONCURRENCY = 6;
export const DIRECT_PROBE_CONNECT_TIMEOUT_MS = 6_000;
export const XHR_REQUEST_TIMEOUT_MS = 120_000;

export interface MediaUploadClientOptions {
	/** Reports bytes uploaded for the currently active file. */
	onProgress: (loaded: number, totalSize: number, startedAt: number, routeLabel?: string) => void;
}

export interface MediaUploadReferences {
	bookId?: string | null;
	volumeId?: string | null;
}

/**
 * XHR transport of the media library: single-request uploads, multipart
 * uploads with a direct-to-R2 probe and same-origin fallback, cancellation.
 * Browser-only (XMLHttpRequest/File), but has no module-level DOM access.
 */
export function createMediaUploadClient({ onProgress }: MediaUploadClientOptions) {
	let activeXhrs: XMLHttpRequest[] = [];
	let uploadCancelled = false;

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

	async function uploadSingleFile(
		file: File,
		uploadType: MediaType,
		folder: string,
		references: MediaUploadReferences = {}
	): Promise<MediaLibraryFile> {
		const startedAt = Date.now();
		const form = new FormData();
		form.set('type', uploadType);
		form.set('folder', folder);
		form.set('file', file);
		if (references.bookId) form.set('bookId', references.bookId);
		if (references.volumeId) form.set('volumeId', references.volumeId);

		const payload = await xhrUpload<{ file: MediaLibraryFile }>({
			method: 'POST',
			url: '/api/admin/r2/files',
			body: form,
			onProgress: (loaded, totalSize) => onProgress(loaded, totalSize || file.size, startedAt)
		});
		return payload.file;
	}

	async function uploadMultipartFile(
		file: File,
		uploadType: Exclude<MediaType, 'image'>,
		folder: string,
		references: MediaUploadReferences = {}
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
			return uploadSingleFile(file, uploadType, folder, references);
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
			onProgress(sum, file.size, startedAt, useDirect ? 'R2 напрямую' : 'через сервер');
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
							onProgress(partLoadedBytes[0]!, file.size, startedAt, 'R2 напрямую');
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

			onProgress(file.size, file.size, startedAt);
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
					bookId: references.bookId || null,
					volumeId: references.volumeId || null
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

	function cancel() {
		uploadCancelled = true;
		for (const xhr of activeXhrs) xhr.abort();
	}

	function reset() {
		activeXhrs = [];
		uploadCancelled = false;
	}

	return { uploadSingleFile, uploadMultipartFile, cancel, reset };
}

export type MediaUploadClient = ReturnType<typeof createMediaUploadClient>;
