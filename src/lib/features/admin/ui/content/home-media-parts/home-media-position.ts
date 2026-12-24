export type HomeMediaKind = 'image' | 'video';
export type HomeMediaOrientation = 'portrait' | 'landscape';
export type HomeMediaAxis = 'x' | 'y';

export interface HomeMediaPoint {
	x: number;
	y: number;
}

export interface HomeMediaPositions {
	image: Record<HomeMediaOrientation, HomeMediaPoint>;
	video: Record<HomeMediaOrientation, HomeMediaPoint>;
}

export interface HomeMediaPositionInput {
	imagePortraitX?: number;
	imagePortraitY?: number;
	imageLandscapeX?: number;
	imageLandscapeY?: number;
	videoPortraitX?: number;
	videoPortraitY?: number;
	videoLandscapeX?: number;
	videoLandscapeY?: number;
}

export interface HomeMediaFrameSize {
	width: number;
	height: number;
}

export interface HomeMediaSize {
	width: number;
	height: number;
}

const CENTER = 50;

export function clampHomeMediaPosition(value: number): number {
	return Math.max(0, Math.min(100, Math.round(value)));
}

/** Builds the editable position matrix from the book's saved values. */
export function createHomeMediaPositions(input: HomeMediaPositionInput = {}): HomeMediaPositions {
	return {
		image: {
			portrait: { x: input.imagePortraitX ?? CENTER, y: input.imagePortraitY ?? CENTER },
			landscape: { x: input.imageLandscapeX ?? CENTER, y: input.imageLandscapeY ?? CENTER }
		},
		video: {
			portrait: { x: input.videoPortraitX ?? CENTER, y: input.videoPortraitY ?? CENTER },
			landscape: { x: input.videoLandscapeX ?? CENTER, y: input.videoLandscapeY ?? CENTER }
		}
	};
}

export function getHomeMediaPosition(
	positions: HomeMediaPositions,
	media: HomeMediaKind,
	orientation: HomeMediaOrientation
): HomeMediaPoint {
	return positions[media][orientation];
}

export function setHomeMediaPosition(
	positions: HomeMediaPositions,
	media: HomeMediaKind,
	orientation: HomeMediaOrientation,
	x: number,
	y: number
): HomeMediaPositions {
	const point = { x: clampHomeMediaPosition(x), y: clampHomeMediaPosition(y) };
	if (media === 'image') {
		return { ...positions, image: { ...positions.image, [orientation]: point } };
	}
	return { ...positions, video: { ...positions.video, [orientation]: point } };
}

/** Copies both image positions (portrait and landscape) onto the video. */
export function fitVideoToHomeMediaPositions(positions: HomeMediaPositions): HomeMediaPositions {
	return {
		...positions,
		video: {
			portrait: { ...positions.image.portrait },
			landscape: { ...positions.image.landscape }
		}
	};
}

export function resetHomeMediaPositions(): HomeMediaPositions {
	return createHomeMediaPositions();
}

export function formatHomeMediaPosition(point: HomeMediaPoint): string {
	return String(point.x) + '% ' + String(point.y) + '%';
}

/** Hidden input names must stay identical to the book form fields. */
export function homeMediaFieldName(
	media: HomeMediaKind,
	orientation: HomeMediaOrientation,
	axis: HomeMediaAxis
): string {
	const mediaPart = media.charAt(0).toUpperCase() + media.slice(1);
	const orientationPart = orientation.charAt(0).toUpperCase() + orientation.slice(1);
	return 'home' + mediaPart + orientationPart + axis.toUpperCase();
}

export interface HomeMediaDragOverflow {
	overflowX: number;
	overflowY: number;
}

/** object-cover overflow in pixels; null means the media has no usable size yet. */
export function measureHomeMediaDragOverflow(
	frame: HomeMediaFrameSize,
	natural: HomeMediaSize
): HomeMediaDragOverflow | null {
	if (!natural.width || !natural.height || !frame.width || !frame.height) return null;
	const scale = Math.max(frame.width / natural.width, frame.height / natural.height);
	return {
		overflowX: Math.max(0, natural.width * scale - frame.width),
		overflowY: Math.max(0, natural.height * scale - frame.height)
	};
}

/** Moves the visible crop opposite to the pointer, in percents. */
export function dragHomeMediaPosition(
	start: HomeMediaPoint,
	deltaX: number,
	deltaY: number,
	overflow: HomeMediaDragOverflow
): HomeMediaPoint {
	return {
		x: overflow.overflowX > 0 ? start.x - (deltaX / overflow.overflowX) * 100 : start.x,
		y: overflow.overflowY > 0 ? start.y - (deltaY / overflow.overflowY) * 100 : start.y
	};
}

export function applyHomeMediaDrag(
	positions: HomeMediaPositions,
	media: HomeMediaKind,
	orientation: HomeMediaOrientation,
	start: HomeMediaPoint,
	deltaX: number,
	deltaY: number,
	overflow: HomeMediaDragOverflow
): HomeMediaPositions {
	const next = dragHomeMediaPosition(start, deltaX, deltaY, overflow);
	return setHomeMediaPosition(positions, media, orientation, next.x, next.y);
}
