import { adminStrings } from '$lib/shared/constants';
import { isOpenableUrl } from '$lib/shared/lib/utils';
import type { AdminErrorsPageData } from '$lib/server/admin-errors-page';

export type AdminErrorsViewData = AdminErrorsPageData & { isFullAdmin: boolean };
export type ErrorLogEntry = AdminErrorsPageData['logs'][number];
export type ErrorCounts = AdminErrorsPageData['counts'];

export type ErrorStatusFilter = 'open' | 'resolved' | 'all';
export type ErrorSourceFilter = 'all' | 'server' | 'client' | 'media';
export type ErrorClearAction = 'clearResolved' | 'clearAll';

export interface ErrorsFilterSelection {
	status: ErrorStatusFilter;
	source: ErrorSourceFilter;
}

export interface ErrorFilterTab<T extends string> {
	value: T;
	label: string;
}

export const ERROR_STATUS_TABS: ErrorFilterTab<ErrorStatusFilter>[] = [
	{ value: 'open', label: adminStrings.statusOpen },
	{ value: 'resolved', label: adminStrings.statusResolved },
	{ value: 'all', label: adminStrings.filterAll }
];

export const ERROR_SOURCE_TABS: ErrorFilterTab<ErrorSourceFilter>[] = [
	{ value: 'all', label: adminStrings.filterAll },
	{ value: 'server', label: adminStrings.sourceServer },
	{ value: 'client', label: adminStrings.sourceClient },
	{ value: 'media', label: adminStrings.sourceMedia }
];

export function isErrorStatusFilter(value: string): value is ErrorStatusFilter {
	return value === 'open' || value === 'resolved' || value === 'all';
}

export function isErrorSourceFilter(value: string): value is ErrorSourceFilter {
	return value === 'all' || value === 'server' || value === 'client' || value === 'media';
}

/** The loader already sanitizes the query; the guard keeps the props typed. */
export function resolveErrorsFilters(filters: {
	status: string;
	source: string;
}): ErrorsFilterSelection {
	return {
		status: isErrorStatusFilter(filters.status) ? filters.status : 'open',
		source: isErrorSourceFilter(filters.source) ? filters.source : 'all'
	};
}

export function errorsStatusPatch(status: ErrorStatusFilter): Record<string, string | null> {
	return { status, page: '1' };
}

/** Source `all` is the default and is removed from the URL, matching the old tabs. */
export function errorsSourcePatch(source: ErrorSourceFilter): Record<string, string | null> {
	return { source: source === 'all' ? null : source, page: '1' };
}

export function buildErrorsQuery(search: string, patch: Record<string, string | null>): string {
	const params = new URLSearchParams(search);
	for (const [key, value] of Object.entries(patch)) {
		if (!value) params.delete(key);
		else params.set(key, value);
	}
	const query = params.toString();
	return query ? '?' + query : '';
}

export function formatErrorDateTime(value: Date | string | null | undefined): string {
	if (!value) return '—';
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return '—';
	return new Intl.DateTimeFormat('ru-RU', {
		day: '2-digit',
		month: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit'
	}).format(date);
}

export function errorSourceLabel(source: string): 'SERVER' | 'CLIENT' | 'MEDIA' {
	return source === 'server' ? 'SERVER' : source === 'media' ? 'MEDIA' : 'CLIENT';
}

export function errorSourceBadgeVariant(source: string): 'destructive' | 'secondary' | 'outline' {
	return source === 'server' ? 'destructive' : source === 'media' ? 'outline' : 'secondary';
}

export function errorSourceBadgeClass(source: string): string {
	return source === 'media'
		? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
		: '';
}

/** Media errors may link to the broken file, but only when the stored URL is safe to open. */
export function canOpenErrorFile(entry: Pick<ErrorLogEntry, 'source' | 'url'>): boolean {
	return entry.source === 'media' && isOpenableUrl(entry.url);
}

export function errorEntryHasDetails(entry: Pick<ErrorLogEntry, 'stack' | 'userAgent'>): boolean {
	return Boolean(entry.stack || entry.userAgent);
}
