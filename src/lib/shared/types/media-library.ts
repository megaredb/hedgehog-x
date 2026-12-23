/**
 * Media library DTOs shared by the R2 server module and admin UI components.
 * Pure types only: safe to import from both client and server.
 */
export type MediaType = 'image' | 'audio' | 'video' | 'document';

export interface MediaLibraryFile {
	id?: string;
	key: string;
	url: string;
	name: string;
	size: number;
	lastModified: string | null;
	type: MediaType;
	folder?: string;
	mimeType?: string | null;
	width?: number | null;
	height?: number | null;
	blurhash?: string | null;
	themeColor?: string | null;
	durationSeconds?: number | null;
	alt?: string | null;
	tags?: string[];
	bookId?: string | null;
	volumeId?: string | null;
	usedIn?: Array<{ kind: string; id: string; label: string }>;
	deduplicated?: boolean;
}
