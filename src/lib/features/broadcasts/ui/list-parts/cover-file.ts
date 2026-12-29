import { strings } from '$lib/shared/constants';

export const COVER_ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;
export const COVER_ACCEPT_ATTR = COVER_ACCEPTED_TYPES.join(',');

export interface CoverFileLike {
	type: string;
	size: number;
}

/** Mirrors the server-side cover limits: image type first, then the byte size. */
export function validateCoverFile(file: CoverFileLike, maxBytes: number): string | null {
	if (!(COVER_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
		return strings.broadcasts.coverSupportedFormats;
	}
	if (file.size > maxBytes) {
		return strings.broadcasts.coverTooLarge(Math.round(maxBytes / 1024 / 1024));
	}
	return null;
}
