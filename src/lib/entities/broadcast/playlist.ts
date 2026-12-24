import { DEFAULT_AUDIO_VERSION, MAX_AUDIO_VERSION_LENGTH } from '$lib/entities/audio';

/** Hard upper bound for one broadcast program (keeps payload and DB work bounded). */
export const MAX_BROADCAST_ITEMS = 100;
export const MAX_BROADCAST_PLAYLIST_RAW_LENGTH = 64 * 1024;

const MAX_CHAPTER_ID_LENGTH = 128;

/** Wire format of one program entry: hidden `items` JSON and broadcast_items row. */
export interface BroadcastProgramEntry {
	chapterId: string;
	versionId: string;
}

/** Item snapshot returned by the edit load (broadcast_items + display fields). */
export interface BroadcastPlaylistEditingItem {
	id?: string | null;
	chapterId: string;
	versionId: string;
	title?: string | null;
	chapterNumber?: number | null;
	volumeTitle?: string | null;
	bookTitle?: string | null;
	durationSeconds?: number | null;
}

export interface BroadcastPlaylistFallback {
	title?: string | null;
	chapterNumber?: number | null;
	volumeTitle?: string | null;
	bookTitle?: string | null;
	durationSeconds?: number | null;
	versionLabel?: string | null;
}

/** Client-side playlist row: stable key plus optional editing snapshot fallback. */
export interface BroadcastPlaylistRow extends BroadcastProgramEntry {
	key: string;
	fallback?: BroadcastPlaylistFallback;
}

export type BroadcastPlaylistParseError = 'empty' | 'invalid' | 'too_many' | 'too_large';

export type BroadcastPlaylistParseResult =
	{ ok: true; items: BroadcastProgramEntry[] } | { ok: false; error: BroadcastPlaylistParseError };

function normalizeChapterId(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	if (!trimmed || trimmed.length > MAX_CHAPTER_ID_LENGTH) return null;
	return trimmed;
}

function normalizePlaylistVersionId(value: unknown): string | null {
	if (value === undefined || value === null) return DEFAULT_AUDIO_VERSION;
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	if (!trimmed) return DEFAULT_AUDIO_VERSION;
	if (trimmed.length > MAX_AUDIO_VERSION_LENGTH) return null;
	return trimmed;
}

/**
 * Parses the program payload. New clients send `items` as a JSON array of
 * `{chapterId, versionId}`; legacy clients that only send `chapterId`/`versionId`
 * (or an empty items array) fall back to that single chapter.
 */
export function parseBroadcastPlaylist(
	raw: unknown,
	fallback?: { chapterId?: unknown; versionId?: unknown }
): BroadcastPlaylistParseResult {
	let parsed: unknown = null;
	let hasParsed = false;
	if (raw === null || raw === undefined) {
		// Legacy form: fall through to chapterId/versionId.
	} else if (typeof raw === 'string') {
		if (raw.length > MAX_BROADCAST_PLAYLIST_RAW_LENGTH) {
			return { ok: false, error: 'too_large' };
		}
		const trimmed = raw.trim();
		if (trimmed) {
			try {
				parsed = JSON.parse(trimmed);
				hasParsed = true;
			} catch {
				return { ok: false, error: 'invalid' };
			}
		}
	} else if (Array.isArray(raw)) {
		parsed = raw;
		hasParsed = true;
	} else {
		return { ok: false, error: 'invalid' };
	}

	if (hasParsed) {
		if (!Array.isArray(parsed)) return { ok: false, error: 'invalid' };
		if (parsed.length > MAX_BROADCAST_ITEMS) return { ok: false, error: 'too_many' };
		if (parsed.length > 0) {
			const items: BroadcastProgramEntry[] = [];
			for (const entry of parsed) {
				if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
					return { ok: false, error: 'invalid' };
				}
				const record = entry as Record<string, unknown>;
				const chapterId = normalizeChapterId(record.chapterId);
				if (!chapterId) return { ok: false, error: 'invalid' };
				const versionId = normalizePlaylistVersionId(record.versionId);
				if (!versionId) return { ok: false, error: 'invalid' };
				items.push({ chapterId, versionId });
			}
			return { ok: true, items };
		}
	}

	const chapterId = normalizeChapterId(fallback?.chapterId);
	if (!chapterId) return { ok: false, error: 'empty' };
	const versionId = normalizePlaylistVersionId(fallback?.versionId);
	if (!versionId) return { ok: false, error: 'invalid' };
	return { ok: true, items: [{ chapterId, versionId }] };
}

/** Serializes only the contract fields; display metadata never leaves the browser. */
export function serializeBroadcastPlaylist(items: readonly BroadcastProgramEntry[]): string {
	return JSON.stringify(
		items.map((item) => ({ chapterId: item.chapterId, versionId: item.versionId || 'default' }))
	);
}

export interface PlaylistLibraryVersion {
	versionId: string;
	title: string;
	label: string;
	durationSeconds: number;
}

export interface PlaylistLibraryChapter {
	id: string;
	title: string;
	chapterNumber: number;
	durationSeconds: number;
	versions: PlaylistLibraryVersion[];
}

export interface PlaylistLibraryVolume {
	title: string;
	chapters: PlaylistLibraryChapter[];
}

export interface PlaylistLibraryBook {
	title: string;
	volumes: PlaylistLibraryVolume[];
}

export interface BroadcastPlaylistResolvedRow extends BroadcastProgramEntry {
	key: string;
	available: boolean;
	title: string;
	chapterNumber: number | null;
	bookTitle: string | null;
	volumeTitle: string | null;
	versionLabel: string | null;
	durationSeconds: number;
}

/** Resolves display metadata and availability for the program preview rows. */
export function resolveBroadcastPlaylist(
	library: readonly PlaylistLibraryBook[],
	rows: readonly BroadcastPlaylistRow[]
): BroadcastPlaylistResolvedRow[] {
	const index = new Map<
		string,
		{ bookTitle: string; volumeTitle: string; chapter: PlaylistLibraryChapter }
	>();
	for (const book of library) {
		for (const volume of book.volumes) {
			for (const chapter of volume.chapters) {
				index.set(chapter.id, { bookTitle: book.title, volumeTitle: volume.title, chapter });
			}
		}
	}
	return rows.map((row) => {
		const fallback = row.fallback;
		const found = index.get(row.chapterId);
		if (!found) {
			return {
				key: row.key,
				chapterId: row.chapterId,
				versionId: row.versionId,
				available: false,
				title: fallback?.title ?? '',
				chapterNumber: fallback?.chapterNumber ?? null,
				bookTitle: fallback?.bookTitle ?? null,
				volumeTitle: fallback?.volumeTitle ?? null,
				versionLabel:
					row.versionId === 'default' ? null : (fallback?.versionLabel ?? row.versionId),
				durationSeconds: fallback?.durationSeconds ?? 0
			};
		}
		const { chapter } = found;
		const version =
			row.versionId === 'default'
				? null
				: (chapter.versions.find((candidate) => candidate.versionId === row.versionId) ?? null);
		const available = row.versionId === 'default' || version !== null;
		return {
			key: row.key,
			chapterId: row.chapterId,
			versionId: row.versionId,
			available,
			title: chapter.title,
			chapterNumber: chapter.chapterNumber,
			bookTitle: found.bookTitle,
			volumeTitle: found.volumeTitle,
			versionLabel:
				row.versionId === 'default'
					? null
					: (version?.label ?? fallback?.versionLabel ?? row.versionId),
			durationSeconds: available
				? (version?.durationSeconds ?? chapter.durationSeconds)
				: (fallback?.durationSeconds ?? 0)
		};
	});
}

/** Builds the initial program state from the edit load (or legacy single chapter). */
export function buildInitialBroadcastPlaylist(
	source:
		| {
				chapterId?: string | null;
				versionId?: string | null;
				items?: readonly BroadcastPlaylistEditingItem[] | null;
		  }
		| null
		| undefined
): BroadcastPlaylistRow[] {
	if (!source) return [];
	const sourceItems = source.items ?? [];
	if (sourceItems.length > 0) {
		return sourceItems.map((item, index) => ({
			key: item.id ?? `fallback-${index}`,
			chapterId: item.chapterId,
			versionId: item.versionId || 'default',
			fallback: item.title
				? {
						title: item.title,
						chapterNumber: item.chapterNumber,
						volumeTitle: item.volumeTitle,
						bookTitle: item.bookTitle,
						durationSeconds: item.durationSeconds
					}
				: undefined
		}));
	}
	if (source.chapterId) {
		return [
			{
				key: 'legacy-0',
				chapterId: source.chapterId,
				versionId: source.versionId || 'default'
			}
		];
	}
	return [];
}
