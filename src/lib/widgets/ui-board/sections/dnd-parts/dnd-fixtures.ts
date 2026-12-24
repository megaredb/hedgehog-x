import type {
	BroadcastPlaylistItem,
	BroadcastPlaylistRow,
	BroadcastTimelineSegment
} from '$lib/entities/broadcast';
import type { PickerBook, PickerChapter } from '$lib/shared/types';

/** Board-local demo library for the playlist editor and the program panel. */
export const dndLibrary: PickerBook[] = [
	{
		id: 'ub-dnd-book-north',
		title: 'Северный тракт',
		coverUrl: '/img/overlord.webp',
		volumes: [
			{
				id: 'ub-dnd-vol-1',
				title: 'Эхо северных лесов',
				volumeNumber: 1,
				displayLabel: 'Том 1',
				badgeLabel: null,
				coverUrl: '/img/overlord.webp',
				chapters: [
					{
						id: 'ub-dnd-a1',
						title: 'Пролог. Дорога в снегу',
						chapterNumber: 1,
						durationSeconds: 1532,
						versions: [],
						published: true
					},
					{
						id: 'ub-dnd-a2',
						title: 'Огни на том берегу',
						chapterNumber: 2,
						durationSeconds: 1418,
						versions: [
							{
								versionId: 'voice-alt',
								title: 'Тихий голос',
								label: 'Альтернативная',
								durationSeconds: 1380
							}
						],
						published: true
					},
					{
						id: 'ub-dnd-a3',
						title: 'Тишина за поворотом',
						chapterNumber: 3,
						durationSeconds: 1264,
						versions: [],
						published: true
					}
				]
			},
			{
				id: 'ub-dnd-vol-2',
				title: 'Снег на станции',
				volumeNumber: 2,
				displayLabel: 'Том 2',
				badgeLabel: null,
				coverUrl: '/img/mushoku_tensei.webp',
				chapters: [
					{
						id: 'ub-dnd-b1',
						title: 'Поезд в 4:10',
						chapterNumber: 1,
						durationSeconds: 1620,
						versions: [],
						published: true
					},
					{
						id: 'ub-dnd-b2',
						title: 'Смотритель',
						chapterNumber: 2,
						durationSeconds: 980,
						versions: [],
						published: true
					}
				]
			},
			{
				id: 'ub-dnd-vol-3',
				title: 'За рекой',
				volumeNumber: 3,
				displayLabel: 'Том 3',
				badgeLabel: null,
				coverUrl: '/img/overlord.webp',
				chapters: [
					{
						id: 'ub-dnd-c1',
						title: 'Мост',
						chapterNumber: 1,
						durationSeconds: 1200,
						versions: [],
						published: true
					},
					{
						id: 'ub-dnd-c2',
						title: 'Голоса за окном',
						chapterNumber: 2,
						durationSeconds: 1580,
						versions: [],
						published: true
					}
				]
			}
		]
	}
];

interface FoundChapter {
	book: PickerBook;
	volume: PickerBook['volumes'][number];
	chapter: PickerChapter;
}

function findChapter(chapterId: string): FoundChapter {
	for (const book of dndLibrary) {
		for (const volume of book.volumes) {
			const chapter = volume.chapters.find((entry) => entry.id === chapterId);
			if (chapter) return { book, volume, chapter };
		}
	}
	throw new Error(`Unknown DnD fixture chapter: ${chapterId}`);
}

export type PlaylistEditorVariant = 'filled' | 'empty' | 'unavailable';

/** Fresh rows for one playlist editor instance (the component owns the order via onChange). */
export function createPlaylistRows(variant: PlaylistEditorVariant): BroadcastPlaylistRow[] {
	if (variant === 'empty') return [];
	if (variant === 'unavailable') {
		return [
			{ key: 'ub-dnd-row-a3', chapterId: 'ub-dnd-a3', versionId: 'default' },
			{
				key: 'ub-dnd-row-removed',
				chapterId: 'ub-dnd-removed',
				versionId: 'default',
				fallback: {
					title: 'Удалённая глава',
					chapterNumber: 4,
					bookTitle: 'Архив',
					volumeTitle: 'Том 0',
					durationSeconds: 0
				}
			},
			{
				key: 'ub-dnd-row-stale',
				chapterId: 'ub-dnd-b2',
				versionId: 'stale-voice',
				fallback: {
					title: 'Смотритель',
					chapterNumber: 2,
					bookTitle: 'Северный тракт',
					volumeTitle: 'Снег на станции',
					durationSeconds: 980,
					versionLabel: 'stale-voice'
				}
			}
		];
	}
	return [
		{ key: 'ub-dnd-row-1', chapterId: 'ub-dnd-a1', versionId: 'default' },
		{ key: 'ub-dnd-row-2', chapterId: 'ub-dnd-a2', versionId: 'voice-alt' },
		{ key: 'ub-dnd-row-3', chapterId: 'ub-dnd-b1', versionId: 'default' },
		{ key: 'ub-dnd-row-4', chapterId: 'ub-dnd-c1', versionId: 'default' }
	];
}

/** Fresh program rows: two chapters in each of the three volumes. */
export function createProgramItems(): BroadcastPlaylistItem[] {
	const chapterIds = ['ub-dnd-a1', 'ub-dnd-a2', 'ub-dnd-b1', 'ub-dnd-b2', 'ub-dnd-c1', 'ub-dnd-c2'];
	return chapterIds.map((chapterId, position) => buildProgramItem(chapterId, position));
}

export function buildProgramItem(
	chapterId: string,
	position: number,
	overrides: Partial<Pick<BroadcastPlaylistItem, 'id' | 'versionId'>> = {}
): BroadcastPlaylistItem {
	const { book, volume, chapter } = findChapter(chapterId);
	const version =
		overrides.versionId && overrides.versionId !== 'default'
			? chapter.versions.find((candidate) => candidate.versionId === overrides.versionId)
			: null;
	return {
		id: overrides.id ?? `ub-dnd-prog-${chapterId.replace('ub-dnd-', '')}`,
		broadcastId: 'ub-dnd-broadcast',
		position,
		chapterId,
		versionId: overrides.versionId ?? 'default',
		title: chapter.title,
		chapterNumber: chapter.chapterNumber,
		volumeId: volume.id,
		volumeTitle: volume.title,
		bookId: book.id,
		bookTitle: book.title,
		audioUrl: '',
		durationSeconds: version?.durationSeconds ?? chapter.durationSeconds,
		volumeCoverUrl: volume.coverUrl ?? null,
		volumeDurationSeconds: volume.chapters.reduce(
			(sum, entry) => sum + Math.max(0, entry.durationSeconds),
			0
		),
		createdAt: '2026-01-01T00:00:00.000Z'
	};
}

/** Current program row in the host demo (volume 2 → volumes 1 and 3 stay reorderable). */
export const dndProgramHostCurrentId = 'ub-dnd-prog-b1';
/** Current program row in the listener demo. */
export const dndProgramListenerCurrentId = 'ub-dnd-prog-c2';

/** Listener progress: one fully heard chapter, one partially heard chapter. */
export function createListenerSegments(
	items: readonly BroadcastPlaylistItem[]
): BroadcastTimelineSegment[] {
	return items
		.filter((item) => item.chapterId === 'ub-dnd-a1' || item.chapterId === 'ub-dnd-a2')
		.map((item, index) => ({
			id: `ub-dnd-seg-${index}`,
			broadcastId: 'ub-dnd-broadcast',
			itemId: item.id,
			programStartSeconds: 0,
			programEndSeconds: null,
			audioStartSeconds: 0,
			audioEndSeconds:
				item.chapterId === 'ub-dnd-a1' ? item.durationSeconds : item.durationSeconds * 0.45,
			playbackRate: 1,
			createdAt: '2026-01-01T00:00:00.000Z'
		}));
}
