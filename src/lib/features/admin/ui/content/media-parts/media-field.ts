import { adminStrings } from '$lib/shared/constants';

export type MediaKind = 'image' | 'video';
export type MediaAspect = 'cover' | 'wide';

export interface MediaFieldMeta {
	openTitle: string;
	removeTitle: string;
	emptyHint: string;
}

/** Titles and the empty hint differ only by kind; one mapping keeps the RU strings in one place. */
export function mediaFieldMeta(kind: MediaKind): MediaFieldMeta {
	if (kind === 'video') {
		return {
			openTitle: adminStrings.videoFieldOpenTitle,
			removeTitle: adminStrings.videoFieldRemoveTitle,
			emptyHint: adminStrings.r2VideoHint
		};
	}
	return {
		openTitle: adminStrings.imageFieldOpenTitle,
		removeTitle: adminStrings.imageFieldRemoveTitle,
		emptyHint: adminStrings.r2ImageHint
	};
}

/** Portrait covers are narrow; wide images, video and all previews share the wider frame. */
export function mediaFieldPreviewClass(kind: MediaKind, aspect: MediaAspect): string {
	return kind === 'image' && aspect === 'cover' ? 'h-24 w-16' : 'h-24 w-32';
}

/** Last decoded path segment is the human-readable file name of an uploaded media URL. */
export function mediaFieldFileName(url: string): string {
	if (!url) return '';
	try {
		const parsed = new URL(url, 'http://local');
		return decodeURIComponent(parsed.pathname.split('/').pop() ?? '') || url;
	} catch {
		return url;
	}
}
