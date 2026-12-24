import { isValidDateKey } from '$lib/entities/listening';

export const MOMENT_PROPOSAL_STATUSES = ['pending', 'approved', 'rejected'] as const;
export const MOMENT_PROPOSAL_ACTIONS = ['create', 'update'] as const;
export const MOMENT_PROPOSAL_SORTS = ['newest', 'oldest', 'time-asc', 'time-desc'] as const;
export const MOMENT_PROPOSAL_PAGE_SIZES = [25, 50] as const;

export type MomentProposalStatus = (typeof MOMENT_PROPOSAL_STATUSES)[number];
export type MomentProposalAction = (typeof MOMENT_PROPOSAL_ACTIONS)[number];
export type MomentProposalSort = (typeof MOMENT_PROPOSAL_SORTS)[number];
export type MomentProposalStatusFilter = 'all' | MomentProposalStatus;
export type MomentProposalActionFilter = 'all' | MomentProposalAction;
export type MomentProposalPageSize = (typeof MOMENT_PROPOSAL_PAGE_SIZES)[number];

export interface MomentProposalsQuery {
	q: string;
	status: MomentProposalStatusFilter;
	action: MomentProposalActionFilter;
	sort: MomentProposalSort;
	createdFrom: string | null;
	createdTo: string | null;
	page: number;
	pageSize: MomentProposalPageSize;
}

export const DEFAULT_MOMENT_PROPOSALS_QUERY: Readonly<MomentProposalsQuery> = {
	q: '',
	status: 'all',
	action: 'all',
	sort: 'newest',
	createdFrom: null,
	createdTo: null,
	page: 1,
	pageSize: 25
};

type QueryParams = Pick<URLSearchParams, 'get'>;

function pickAllowed<T extends string>(allowed: readonly T[], raw: string | null): T | null {
	if (!raw) return null;
	return (allowed as readonly string[]).includes(raw) ? (raw as T) : null;
}

function pickDateKey(raw: string | null): string | null {
	const value = (raw ?? '').trim();
	return isValidDateKey(value) ? value : null;
}

/** Normalizes untrusted filter URL params for the profile moments page. */
export function parseMomentProposalsQuery(params: QueryParams): MomentProposalsQuery {
	const status = pickAllowed(MOMENT_PROPOSAL_STATUSES, params.get('status')) ?? 'all';
	const action = pickAllowed(MOMENT_PROPOSAL_ACTIONS, params.get('action')) ?? 'all';
	const sort = pickAllowed(MOMENT_PROPOSAL_SORTS, params.get('sort')) ?? 'newest';
	const rawPage = Number(params.get('page'));
	const page = Number.isInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 10_000) : 1;
	const rawPageSize = Number(params.get('pageSize'));
	const pageSize: MomentProposalPageSize = rawPageSize === 50 ? 50 : 25;
	return {
		q: (params.get('q') ?? '').trim().slice(0, 120),
		status,
		action,
		sort,
		createdFrom: pickDateKey(params.get('createdFrom')),
		createdTo: pickDateKey(params.get('createdTo')),
		page,
		pageSize
	};
}

export function hasActiveMomentProposalFilters(query: MomentProposalsQuery): boolean {
	return Boolean(
		query.q ||
		query.status !== 'all' ||
		query.action !== 'all' ||
		query.createdFrom ||
		query.createdTo
	);
}

export function isInvalidMomentProposalDateRange(query: MomentProposalsQuery): boolean {
	return Boolean(query.createdFrom && query.createdTo && query.createdFrom > query.createdTo);
}

/** Start of a Moscow calendar day (UTC+3) for an inclusive createdFrom filter. */
export function moscowDayStart(dateKey: string | null | undefined): Date | null {
	if (!dateKey || !isValidDateKey(dateKey)) return null;
	const value = new Date(`${dateKey}T00:00:00+03:00`);
	return Number.isNaN(value.getTime()) ? null : value;
}

/** Exclusive upper bound for a createdTo date (the next Moscow midnight). */
export function moscowDayEndExclusive(dateKey: string | null | undefined): Date | null {
	const start = moscowDayStart(dateKey);
	return start ? new Date(start.getTime() + 24 * 60 * 60 * 1000) : null;
}
