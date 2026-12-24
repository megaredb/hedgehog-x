/** Pure helpers and shared types of the admin broadcasts page parts. */
import { adminStrings } from '$lib/shared/constants';
import { normalizeBroadcastSearch } from '$lib/entities/broadcast';
import { formatLocalDateTime } from '$lib/shared/lib/utils';
import type { StatusBadgeVariant } from '$lib/shared/ui/status-badge';
import type { AdminBroadcastsPageData } from '$lib/server/admin-broadcasts-page';

/** Row shape of the admin broadcasts list (load data, not a copy of the SQL schema). */
export type BroadcastListRow = AdminBroadcastsPageData['broadcasts'][number];
export type BroadcastStats = AdminBroadcastsPageData['stats'];
export type BroadcastPagination = AdminBroadcastsPageData['pagination'];

export type BroadcastFilter = 'all' | 'live' | 'scheduled' | 'ended';

export const BROADCAST_FILTERS: readonly BroadcastFilter[] = ['all', 'live', 'scheduled', 'ended'];

/** Reads the `filter` URL param; unknown values fall back to the full list. */
export function parseBroadcastFilter(raw: string | null | undefined): BroadcastFilter {
	return raw === 'live' || raw === 'scheduled' || raw === 'ended' ? raw : 'all';
}

export interface BroadcastFilterTab {
	value: BroadcastFilter;
	label: string;
	count: number;
}

/** Filter chips: the counts come from the whole search result, not from the current page. */
export function broadcastFilterTabs(stats: BroadcastStats): BroadcastFilterTab[] {
	return [
		{ value: 'all', label: adminStrings.broadcastsFilterAll, count: stats.total },
		{ value: 'live', label: adminStrings.broadcastsFilterLive, count: stats.live },
		{ value: 'scheduled', label: adminStrings.broadcastsFilterScheduled, count: stats.scheduled },
		{ value: 'ended', label: adminStrings.broadcastsFilterEnded, count: stats.ended }
	];
}

/** Switches the status filter and always resets pagination. */
export function withBroadcastFilter(search: string, filter: BroadcastFilter): string {
	const params = new URLSearchParams(search);
	if (filter === 'all') params.delete('filter');
	else params.set('filter', filter);
	params.delete('page');
	return params.toString();
}

/** Applies a normalized search query: clears the paging and sort params, keeps the filter. */
export function withBroadcastSearch(search: string, raw: string): string {
	const params = new URLSearchParams(search);
	const query = normalizeBroadcastSearch(raw);
	if (query) params.set('q', query);
	else params.delete('q');
	params.delete('page');
	params.delete('created');
	params.delete('updated');
	return params.toString();
}

/** Sets the 1-based page; `<= 1` returns to the clean first page URL. */
export function withBroadcastPage(search: string, page: number): string {
	const params = new URLSearchParams(search);
	if (page <= 1) params.delete('page');
	else params.set('page', String(page));
	return params.toString();
}

/** Seconds played of a broadcast, clamped to the program duration. */
export function broadcastElapsedSeconds(
	row: Pick<BroadcastListRow, 'startedAt' | 'endedAt' | 'durationSeconds'>,
	now: number
): number {
	const start = row.startedAt ? new Date(row.startedAt).getTime() : 0;
	if (!start) return 0;
	const end = row.endedAt ? new Date(row.endedAt).getTime() : now;
	return Math.max(0, Math.min(row.durationSeconds, (end - start) / 1000));
}

/** Share of the program already played, 0…100 for the live progress bar. */
export function broadcastLivePercent(elapsed: number, durationSeconds: number): number {
	return Math.min(100, (elapsed / Math.max(1, durationSeconds)) * 100);
}

/** Short duration label: `1:05` when hours exist, otherwise `N мин`. */
export function formatBroadcastDuration(
	seconds: number,
	minuteUnit: string = adminStrings.analyticsChartMinUnit
): string {
	const safe = Math.max(0, Math.floor(seconds));
	const h = Math.floor(safe / 3600);
	const m = Math.floor((safe % 3600) / 60);
	return h > 0 ? `${h}:${String(m).padStart(2, '0')}` : `${m} ${minuteUnit}`;
}

/** First six names plus a counter, used as the viewers <summary> tooltip. */
export function broadcastViewerNames(
	viewers: ReadonlyArray<{ name: string }>,
	morePrefix: string = adminStrings.broadcastsMoreNamesPrefix
): string {
	const names = viewers.map((viewer) => viewer.name);
	return names.length > 6
		? names.slice(0, 6).join(', ') + `${morePrefix}${names.length - 6}`
		: names.join(', ');
}

/** The publish action is offered only for a recorded, ended and not yet published broadcast. */
export function canPublishBroadcast(
	row: Pick<BroadcastListRow, 'kind' | 'saveRecording' | 'publishedAt'>
): boolean {
	return row.kind === 'ended' && row.saveRecording && !row.publishedAt;
}

/** Maps the broadcast kind to a shared StatusBadge tone. */
export function broadcastStatusVariant(kind: string): StatusBadgeVariant {
	if (kind === 'live') return 'progress';
	if (kind === 'published') return 'ok';
	if (kind === 'ended') return 'warning';
	return 'info';
}

export function broadcastStatusLabel(kind: string): string {
	if (kind === 'live') return adminStrings.broadcastsStatusLive;
	if (kind === 'published') return adminStrings.broadcastsStatusPublished;
	if (kind === 'ended') return adminStrings.broadcastsStatusEnded;
	return adminStrings.broadcastsStatusScheduled;
}

/** Admin list dates render in the browser TZ and in the Moscow fallback during SSR. */
export function formatBroadcastDate(value: Date | string | null, timeZone?: string): string {
	return formatLocalDateTime(value, { style: 'numeric', timeZone });
}

/** Reads the action error string from `page.form` (or an action result). */
export function broadcastFormError(form: unknown): string {
	if (!form || typeof form !== 'object' || !('error' in form)) return '';
	const error = (form as { error?: unknown }).error;
	return typeof error === 'string' ? error : '';
}
