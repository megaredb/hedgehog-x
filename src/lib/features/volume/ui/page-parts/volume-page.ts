import type { OfflineChapter } from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';
import { extractTelegramDiscussion } from '$lib/shared/lib/utils';

/** Слоты вкладок тома; порядок совпадает с Tabs.List на странице тома. */
export type VolumeTab = 'chapters' | 'bookmarks' | 'illustrations' | 'comments';

export const VOLUME_TABS: readonly VolumeTab[] = [
	'chapters',
	'bookmarks',
	'illustrations',
	'comments'
];

/** Принимает только известные значения `?tab=`, иначе открывает главы. */
export function resolveVolumeTab(queryTab: string | null | undefined): VolumeTab {
	return queryTab === 'bookmarks' || queryTab === 'illustrations' || queryTab === 'comments'
		? queryTab
		: 'chapters';
}

export interface VolumeVersionOption {
	id: string;
	label: string;
	description: string;
}

export interface VolumeAudioVersion {
	id: string;
	label: string;
	description?: string | null;
}

export interface VolumeChapterVersion {
	versionId: string;
}

/**
 * Собирает переключатель версий озвучки: базовая версия есть всегда, остальные
 * показываются только когда у тома действительно есть альтернативные дорожки.
 */
export function buildVolumeVersionOptions(
	audioVersions: readonly VolumeAudioVersion[],
	chapterVersions: readonly VolumeChapterVersion[]
): VolumeVersionOption[] {
	const hasAlternativeVersions = chapterVersions.some((version) => version.versionId !== 'default');
	return [
		{
			id: 'default',
			label: strings.books.newVersionLabel,
			description: strings.books.newVersionDescription
		},
		...(hasAlternativeVersions
			? audioVersions
					.filter((version) => version.id !== 'default')
					.map((version) => ({
						id: version.id,
						label: version.id === 'old' ? strings.books.oldVersionLabel : version.label,
						description: version.description ?? ''
					}))
			: [])
	];
}

/**
 * Локальные главы из Dexie важнее по составу, а серверные — по длительности:
 * последняя сохранённая длительность применяется, только если она положительная.
 */
export function resolveVolumeChapters(
	localChapters: readonly OfflineChapter[],
	serverChapters: readonly OfflineChapter[] | undefined
): OfflineChapter[] {
	if (localChapters.length === 0) return [...(serverChapters ?? [])];
	const authoritative = new Map(
		(serverChapters ?? []).map((chapter) => [chapter.id, chapter.durationSeconds])
	);
	return localChapters.map((chapter) => {
		const durationSeconds = authoritative.get(chapter.id);
		return durationSeconds != null && durationSeconds > 0
			? { ...chapter, durationSeconds }
			: chapter;
	});
}

/** Неопубликованные тома скрыты, но администратор видит и их. */
export function filterVisibleVolumes<T extends { published?: boolean }>(
	volumes: readonly T[],
	includeUnpublished: boolean
): T[] {
	return volumes.filter((volume) => includeUnpublished || volume.published !== false);
}

/** Следующий том в порядке серии книги; последний или отсутствующий — null. */
export function findNextVolume<T extends { id: string }>(
	volumes: readonly T[],
	currentVolumeId: string | null | undefined
): T | null {
	if (!currentVolumeId) return null;
	const currentIndex = volumes.findIndex((volume) => volume.id === currentVolumeId);
	return currentIndex >= 0 ? (volumes[currentIndex + 1] ?? null) : null;
}

/** Последняя глава тома, у которой есть валидная ссылка на обсуждение Telegram. */
export function findLatestTelegramChapter(
	chapters: readonly OfflineChapter[]
): OfflineChapter | null {
	for (let index = chapters.length - 1; index >= 0; index -= 1) {
		const chapter = chapters[index];
		if (extractTelegramDiscussion(chapter.telegramPostUrl)) return chapter;
	}
	return null;
}

/** Берёт версию из адреса, если она есть в переключателе, иначе — текущую. */
export function pickVolumeVersion(
	requestedVersion: string | null | undefined,
	options: readonly { id: string }[],
	fallback: string
): string {
	return requestedVersion && options.some((option) => option.id === requestedVersion)
		? requestedVersion
		: fallback;
}

/**
 * Shallow-адрес для вкладки и версии: дефолты убирают параметры, остальные
 * параметры (`?chapter=`, `?ch=`, `?t=`) и hash сохраняются.
 */
export function volumePageUrl(
	currentHref: string,
	activeTab: VolumeTab,
	selectedVersionId: string
): string {
	const current = new URL(currentHref);
	const next = new URL(current);
	if (activeTab === 'chapters') next.searchParams.delete('tab');
	else next.searchParams.set('tab', activeTab);
	if (selectedVersionId === 'default') next.searchParams.delete('version');
	else next.searchParams.set('version', selectedVersionId);
	return next.pathname + next.search + next.hash;
}

/** OG-аудио: текущая дорожка этого тома, иначе первая глава. */
export function resolveVolumeOgAudioUrl(
	currentTrack: { volumeId?: string | null; url?: string | null } | null | undefined,
	volumeId: string | null | undefined,
	chapters: readonly { audioUrl?: string | null }[]
): string | null {
	if (currentTrack?.volumeId === volumeId && currentTrack?.url) return currentTrack.url;
	return chapters[0]?.audioUrl || null;
}

export const DISCUSSION_STICK_THRESHOLD = 60;

/** Автопрокрутка обсуждения держится, пока пользователь у нижней кромки. */
export function isDiscussionNearBottom(
	scrollHeight: number,
	scrollTop: number,
	clientHeight: number
): boolean {
	return scrollHeight - scrollTop - clientHeight <= DISCUSSION_STICK_THRESHOLD;
}
