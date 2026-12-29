export interface AvatarCropState {
	zoom: number;
	offsetX: number;
	offsetY: number;
}

export const AVATAR_CROP_MIN_ZOOM = 1;
export const AVATAR_CROP_MAX_ZOOM = 3;
export const AVATAR_CROP_OUTPUT_SIZE = 512;

export function avatarCropBaseScale(
	naturalWidth: number,
	naturalHeight: number,
	viewportSize: number
): number {
	if (!(naturalWidth > 0) || !(naturalHeight > 0) || !(viewportSize > 0)) return 1;
	return Math.max(viewportSize / naturalWidth, viewportSize / naturalHeight);
}

export function clampAvatarCropOffset(
	offsetX: number,
	offsetY: number,
	naturalWidth: number,
	naturalHeight: number,
	viewportSize: number,
	zoom: number
): { x: number; y: number } {
	const safeZoom = Math.max(AVATAR_CROP_MIN_ZOOM, Math.min(AVATAR_CROP_MAX_ZOOM, zoom || 1));
	const scale = avatarCropBaseScale(naturalWidth, naturalHeight, viewportSize) * safeZoom;
	const maxX = Math.max(0, (naturalWidth * scale - viewportSize) / 2);
	const maxY = Math.max(0, (naturalHeight * scale - viewportSize) / 2);
	const x = Math.max(-maxX, Math.min(maxX, Number.isFinite(offsetX) ? offsetX : 0));
	const y = Math.max(-maxY, Math.min(maxY, Number.isFinite(offsetY) ? offsetY : 0));
	return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y };
}

/** Source-image rectangle that maps into the square avatar viewport. */
export function avatarCropSourceRect(
	naturalWidth: number,
	naturalHeight: number,
	viewportSize: number,
	crop: AvatarCropState
): { x: number; y: number; size: number } {
	const safeZoom = Math.max(AVATAR_CROP_MIN_ZOOM, Math.min(AVATAR_CROP_MAX_ZOOM, crop.zoom || 1));
	const scale = avatarCropBaseScale(naturalWidth, naturalHeight, viewportSize) * safeZoom;
	const size = Math.min(Math.min(naturalWidth, naturalHeight), viewportSize / scale);
	const centerX = naturalWidth / 2 - (Number.isFinite(crop.offsetX) ? crop.offsetX : 0) / scale;
	const centerY = naturalHeight / 2 - (Number.isFinite(crop.offsetY) ? crop.offsetY : 0) / scale;
	return {
		x: Math.max(0, Math.min(naturalWidth - size, centerX - size / 2)),
		y: Math.max(0, Math.min(naturalHeight - size, centerY - size / 2)),
		size
	};
}

export function setAvatarCropZoom(
	state: AvatarCropState,
	nextZoom: number,
	naturalWidth: number,
	naturalHeight: number,
	viewportSize: number
): AvatarCropState {
	const zoom = Math.max(
		AVATAR_CROP_MIN_ZOOM,
		Math.min(AVATAR_CROP_MAX_ZOOM, Number.isFinite(nextZoom) ? nextZoom : 1)
	);
	const offset = clampAvatarCropOffset(
		state.offsetX,
		state.offsetY,
		naturalWidth,
		naturalHeight,
		viewportSize,
		zoom
	);
	return { zoom, offsetX: offset.x, offsetY: offset.y };
}

/** Draws the current crop into a square PNG (512px) for avatar upload. */
export async function renderAvatarCropToBlob(
	image: HTMLImageElement,
	crop: AvatarCropState,
	viewportSize: number,
	outputSize = AVATAR_CROP_OUTPUT_SIZE
): Promise<Blob | null> {
	if (typeof document === 'undefined') return null;
	const naturalWidth = image.naturalWidth;
	const naturalHeight = image.naturalHeight;
	if (!(naturalWidth > 0) || !(naturalHeight > 0)) return null;
	const source = avatarCropSourceRect(naturalWidth, naturalHeight, viewportSize, crop);
	const canvas = document.createElement('canvas');
	canvas.width = outputSize;
	canvas.height = outputSize;
	const context = canvas.getContext('2d');
	if (!context) return null;
	context.imageSmoothingEnabled = true;
	context.imageSmoothingQuality = 'high';
	context.drawImage(
		image,
		source.x,
		source.y,
		source.size,
		source.size,
		0,
		0,
		outputSize,
		outputSize
	);
	return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export async function createCroppedAvatarFile(
	image: HTMLImageElement,
	crop: AvatarCropState,
	viewportSize: number
): Promise<File | null> {
	const blob = await renderAvatarCropToBlob(image, crop, viewportSize);
	if (!blob) return null;
	return new File([blob], 'avatar.png', { type: blob.type || 'image/png' });
}
