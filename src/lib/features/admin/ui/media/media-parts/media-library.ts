import { adminStrings } from '$lib/shared/constants';
import { formatBytes } from '$lib/shared/lib/utils';
import type { MediaLibraryFile, MediaType } from '$lib/shared/types';

/** Folder names shown in the media library selects and captions. */
export const MEDIA_FOLDER_LABELS: Record<string, string> = {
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

export const MEDIA_TYPE_OPTIONS: ReadonlyArray<{ value: MediaType | 'all'; label: string }> = [
	{ value: 'all', label: 'Все типы' },
	{ value: 'image', label: 'Изображения' },
	{ value: 'audio', label: 'Аудио' },
	{ value: 'video', label: 'Видео' },
	{ value: 'document', label: 'Документы' }
];

export type MediaViewMode = 'masonry' | 'list';
export type MediaBrowserMode = 'pick' | 'manage';

export function defaultMediaViewMode(lockedType: MediaType | null): MediaViewMode {
	return lockedType && lockedType !== 'image' ? 'list' : 'masonry';
}

/** Page size used by GET /api/admin/r2/files for each view mode. */
export function mediaPageLimit(viewMode: MediaViewMode): number {
	return viewMode === 'masonry' ? 36 : 40;
}

export function folderLabel(folder: string | undefined): string {
	if (!folder) return 'Общее';
	return MEDIA_FOLDER_LABELS[folder] ?? folder;
}

export function formatMediaDate(value: string | null | undefined): string {
	if (!value) return '';
	return new Date(value).toLocaleDateString('ru-RU', {
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});
}

export function formatMediaDateTime(value: Date | string | null): string {
	if (!value) return '—';
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return '—';
	return new Intl.DateTimeFormat('ru-RU', {
		day: '2-digit',
		month: '2-digit',
		hour: '2-digit',
		minute: '2-digit'
	}).format(date);
}

const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'];
const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'ogg', 'opus', 'wav', 'aac'];
const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v'];

export function detectUploadType(
	file: { name: string; type: string },
	lockedType: MediaType | null
): MediaType {
	if (lockedType) return lockedType;
	if (file.type.startsWith('image/')) return 'image';
	if (file.type.startsWith('audio/')) return 'audio';
	if (file.type.startsWith('video/')) return 'video';
	const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
	if (IMAGE_EXTENSIONS.includes(ext)) return 'image';
	if (AUDIO_EXTENSIONS.includes(ext)) return 'audio';
	if (VIDEO_EXTENSIONS.includes(ext)) return 'video';
	return 'document';
}

/** The accept attribute of the hidden file input for an upload type. */
export function uploadAccept(type: MediaType): string {
	if (type === 'image') return 'image/png,image/jpeg,image/webp,image/gif,image/avif';
	if (type === 'audio') return 'audio/*,.mp3,.m4a,.ogg,.opus,.wav,.aac';
	if (type === 'video') return 'video/*,.webm,.mp4,.mov,.m4v';
	return '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.epub';
}

/** defaultFolder → explicit folder filter → type default folder. */
export function defaultUploadFolder(
	uploadType: MediaType,
	defaultFolder: string,
	activeFolder: string
): string {
	if (defaultFolder) return defaultFolder;
	if (activeFolder) return activeFolder;
	if (uploadType === 'image') return 'library';
	if (uploadType === 'audio') return 'audio';
	if (uploadType === 'video') return 'video';
	return 'documents';
}

export function isPdfFile(file: Pick<MediaLibraryFile, 'mimeType' | 'name' | 'key'>): boolean {
	return (
		file.mimeType === 'application/pdf' ||
		file.name.toLowerCase().endsWith('.pdf') ||
		file.key.toLowerCase().endsWith('.pdf')
	);
}

export function isTgsFile(file: Pick<MediaLibraryFile, 'mimeType' | 'name' | 'key'>): boolean {
	return (
		file.name.toLowerCase().endsWith('.tgs') ||
		file.key.toLowerCase().endsWith('.tgs') ||
		file.mimeType === 'application/x-tgsticker'
	);
}

export function isGifImageFile(file: Pick<MediaLibraryFile, 'type' | 'name'>): boolean {
	return file.type === 'image' && /\.gif$/i.test(file.name);
}

export type MediaPreviewKind = 'image' | 'audio' | 'video' | 'tgs' | 'pdf' | 'other';

/** The branch of the preview dialog, in the same order as the original markup. */
export function mediaPreviewKind(file: MediaLibraryFile): MediaPreviewKind {
	if (file.type === 'image') return 'image';
	if (file.type === 'audio') return 'audio';
	if (file.type === 'video') return 'video';
	if (isTgsFile(file)) return 'tgs';
	if (isPdfFile(file)) return 'pdf';
	return 'other';
}

export interface MediaFilesQueryInput {
	type: MediaType | 'all';
	page: number;
	limit: number;
	folder?: string;
	search?: string;
	unusedOnly?: boolean;
}

/** Query string for GET /api/admin/r2/files. */
export function buildMediaFilesQuery(input: MediaFilesQueryInput): string {
	const params = new URLSearchParams();
	params.set('type', input.type);
	params.set('page', String(input.page));
	params.set('limit', String(input.limit));
	if (input.folder) params.set('folder', input.folder);
	const query = input.search?.trim();
	if (query) params.set('q', query);
	if (input.unusedOnly) params.set('unusedOnly', '1');
	return params.toString();
}

/** Append the next page while dropping files whose key is already rendered. */
export function mergeMediaFiles(
	existing: MediaLibraryFile[],
	incoming: MediaLibraryFile[]
): MediaLibraryFile[] {
	return [
		...existing,
		...incoming.filter((item) => !existing.some((prev) => prev.key === item.key))
	];
}

export function replaceMediaFile(
	files: MediaLibraryFile[],
	updated: MediaLibraryFile
): MediaLibraryFile[] {
	return files.map((file) => (file.id === updated.id ? updated : file));
}

export function removeMediaFile(
	files: MediaLibraryFile[],
	id: string | undefined
): MediaLibraryFile[] {
	return files.filter((file) => file.id !== id);
}

export function filterUploadQueue(files: ArrayLike<File>): File[] {
	return Array.from(files).filter((file) => file && file.size > 0);
}

export function uploadedFilesDelta(uploaded: MediaLibraryFile[]): number {
	return uploaded.filter((file) => !file.deduplicated).length;
}

export function mediaUsageCount(file: MediaLibraryFile): number {
	return file.usedIn?.length ?? 0;
}

export function canDeleteMediaFile(
	file: MediaLibraryFile,
	mode: MediaBrowserMode,
	isFullAdmin: boolean
): boolean {
	return Boolean(file.id) && mode === 'manage' && isFullAdmin && mediaUsageCount(file) === 0;
}

export function uploadCountLabel(count: number, firstName?: string): string {
	return count === 1 ? `Загружен: ${firstName ?? ''}` : `Загружено файлов: ${count}`;
}

export function describeUploadHttpError(
	status: number,
	payload: { message?: string } | null
): string {
	if (payload?.message) return payload.message;
	if (status === 413) {
		return 'Файл превышает лимит размера сервера или прокси (413). Попробуйте обновить страницу или уменьшить файл.';
	}
	if (status === 504 || status === 524) {
		return (
			'Превышено время ожидания ответа от сервера (' + status + '). Попробуйте повторить загрузку.'
		);
	}
	if (status === 429) {
		return 'Слишком много запросов на загрузку. Подождите минуту и повторите.';
	}
	return `${adminStrings.r2UploadFileError} (HTTP ${status})`;
}

export function formatSpeedAndEta(
	loaded: number,
	totalSize: number,
	startedAt: number,
	routeLabel?: string,
	now: number = Date.now()
): string {
	const elapsedSec = (now - startedAt) / 1000;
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

export interface MediaUploadProgressView {
	percent: number;
	bytesLabel: string;
	speedLabel: string;
}

/** The three progress lines shown inside the upload dropzone. */
export function uploadProgressView(
	loaded: number,
	totalSize: number,
	startedAt: number,
	routeLabel?: string,
	now: number = Date.now()
): MediaUploadProgressView {
	const clamped = Math.min(totalSize, Math.max(0, loaded));
	return {
		percent: totalSize > 0 ? Math.min(99, Math.round((clamped / totalSize) * 100)) : 0,
		bytesLabel: `${formatBytes(clamped)} / ${formatBytes(totalSize)}`,
		speedLabel: formatSpeedAndEta(clamped, totalSize, startedAt, routeLabel, now)
	};
}
