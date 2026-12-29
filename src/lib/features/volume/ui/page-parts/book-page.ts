import type { OfflineVolume } from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';
import { formatDecimalHours } from '$lib/shared/lib/utils';

export type BookVolumesView = 'grid' | 'list';
export type BookVolumesSort = 'order' | 'new' | 'title';

export const BOOK_VIEW_STORAGE_KEY = 'hedgehog:volumes-view';
export const BOOK_SORT_STORAGE_KEY = 'hedgehog:volumes-sort';

export function isBookVolumesView(value: string | null | undefined): value is BookVolumesView {
	return value === 'grid' || value === 'list';
}

export function isBookVolumesSort(value: string | null | undefined): value is BookVolumesSort {
	return value === 'order' || value === 'new' || value === 'title';
}

export function bookVolumesSortLabel(sort: BookVolumesSort): string {
	if (sort === 'new') return strings.books.sortNew;
	if (sort === 'title') return strings.books.sortTitle;
	return strings.books.sortOrder;
}

/** Статистика тома из серверного load; используется только для карточки-подсказки. */
export interface VolumeStats {
	chapterCount: number;
	likesCount: number;
	bookmarksCount: number;
	illustrationsCount: number;
	momentsCount: number;
	durationSeconds: number;
	startYear: number | null;
}

function compareVolumeOrder(a: OfflineVolume, b: OfflineVolume): number {
	return (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || (a.volumeNumber ?? 0) - (b.volumeNumber ?? 0);
}

/**
 * SSR уже отдаёт полный отсортированный список — предпочитаем его, чтобы не
 * было hydration shift, пока Dexie догоняет каталог. Локальный fallback
 * фильтрует по published и сортирует по порядку серии.
 */
export function resolveBookVolumes(
	serverVolumes: readonly OfflineVolume[] | undefined,
	localVolumes: readonly OfflineVolume[],
	includeUnpublished: boolean
): OfflineVolume[] {
	if ((serverVolumes?.length ?? 0) > 0) {
		return serverVolumes!.filter((volume) => includeUnpublished || volume.published !== false);
	}
	return [...localVolumes]
		.filter((volume) => includeUnpublished || volume.published !== false)
		.sort(compareVolumeOrder);
}

/** Порядок отображения томов на странице книги. */
export function sortBookVolumes(
	volumes: readonly OfflineVolume[],
	sortMode: BookVolumesSort
): OfflineVolume[] {
	const list = [...volumes];
	if (sortMode === 'title') return list.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
	if (sortMode === 'new') {
		return list.sort(
			(a, b) =>
				(b.sortOrder ?? 0) - (a.sortOrder ?? 0) || (b.volumeNumber ?? 0) - (a.volumeNumber ?? 0)
		);
	}
	return list.sort(compareVolumeOrder);
}

/** Длительность тома в подсказке: минуты до часа, дальше — часы с дробью. */
export function volumeDurationLabel(seconds: number): string | null {
	if (!Number.isFinite(seconds) || seconds <= 0) return null;
	if (seconds < 3600) return Math.max(1, Math.round(seconds / 60)) + ' мин';
	return formatDecimalHours(seconds) + ' ч';
}

export const VOLUME_STATUS_LABELS: Record<string, string> = {
	ongoing: 'Выходит',
	completed: 'Завершён',
	hatus: 'На паузе',
	dropped: 'Заброшен'
};

export function volumeStatusLabel(status: string | null | undefined): string | null {
	return status ? (VOLUME_STATUS_LABELS[status] ?? null) : null;
}

export interface VolumePopupPlacement {
	left: number;
	top: number;
	width: number;
}

/**
 * Ставит подсказку рядом с карточкой: справа, слева при нехватке места,
 * с прижимом к краям viewport. Ширина 240–360px.
 */
export function computeVolumePopupPlacement(
	anchor: Pick<DOMRect, 'left' | 'right' | 'top'>,
	viewportWidth: number,
	viewportHeight: number
): VolumePopupPlacement {
	const width = Math.min(360, Math.max(240, viewportWidth - 16));
	const gap = 12;
	let left = anchor.right + gap;
	if (left + width > viewportWidth - 8) left = anchor.left - gap - width;
	left = Math.max(8, Math.min(left, viewportWidth - width - 8));
	let top = Math.min(anchor.top, viewportHeight - 360 - 8);
	top = Math.max(8, top);
	return { left, top, width };
}

/** Только мышь показывает hover-подсказку: тап на touch не оставляет её. */
export function isVolumePopupPointer(pointerType: string): boolean {
	return pointerType === 'mouse';
}
