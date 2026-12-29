export interface UploadFileCandidate {
	name: string;
	type?: string;
}

export const STICKER_UPLOAD_ERROR = 'Для стикеров подходят webp/png/jpg, .tgs и .webm';
export const GIF_UPLOAD_ERROR = 'Для GIF подходят mp4/webm';

const STICKER_FILE_PATTERN = /\.(webp|png|jpe?g|tgs|webm)$/i;
const GIF_FILE_PATTERN = /\.(mp4|webm|mov|m4v)$/i;

export function isStickerUploadAllowed(file: UploadFileCandidate): boolean {
	return STICKER_FILE_PATTERN.test(file.name) || (file.type ?? '').startsWith('image/');
}

export function isGifUploadAllowed(file: Pick<UploadFileCandidate, 'name'>): boolean {
	return GIF_FILE_PATTERN.test(file.name);
}

export function filterStickerUploadFiles<T extends UploadFileCandidate>(files: readonly T[]): T[] {
	return files.filter(isStickerUploadAllowed);
}

export function filterGifUploadFiles<T extends Pick<UploadFileCandidate, 'name'>>(
	files: readonly T[]
): T[] {
	return files.filter(isGifUploadAllowed);
}

/** GIF title from the uploaded file name, keeping the import's 120 char ceiling. */
export function gifTitleFromFileName(name: string): string {
	return name.replace(/\.[^.]+$/, '').slice(0, 120) || 'GIF';
}
