export type BroadcastScope = 'all' | 'official' | 'community' | 'mine';

export interface BroadcastScopeOption {
	key: BroadcastScope;
	label: string;
	count: number;
}

/** Minimal shape the list page needs to scope/group broadcasts. */
export interface BroadcastScopeEntry {
	kind: string;
	hostUserId: string | null;
	scheduledStartAt: Date | string;
}

export interface BroadcastScopeCounts {
	all: number;
	official: number;
	community: number;
	mine: number;
}

export interface BroadcastGroups<T extends BroadcastScopeEntry> {
	live: T[];
	scheduled: T[];
	replays: T[];
}

export type BroadcastListNotice = 'created' | 'updated' | null;
export type BroadcastListEmptyKind = 'search' | 'mine' | 'all' | 'scope';

export function normalizeBroadcastScope(value: string | null | undefined): BroadcastScope {
	return value === 'official' || value === 'community' || value === 'mine' ? value : 'all';
}

/** Guests cannot filter by their own broadcasts: the mine scope falls back to all. */
export function resolveBroadcastScope(
	value: string | null | undefined,
	currentUserId: string | null
): BroadcastScope {
	const scope = normalizeBroadcastScope(value);
	return scope === 'mine' && !currentUserId ? 'all' : scope;
}

export function broadcastMatchesScope(
	broadcast: Pick<BroadcastScopeEntry, 'hostUserId'>,
	scope: BroadcastScope,
	currentUserId: string | null
): boolean {
	if (scope === 'all') return true;
	if (scope === 'official') return !broadcast.hostUserId;
	if (scope === 'community') return Boolean(broadcast.hostUserId);
	return broadcast.hostUserId === currentUserId;
}

export function countBroadcastsByScope(
	broadcasts: readonly Pick<BroadcastScopeEntry, 'hostUserId'>[],
	currentUserId: string | null
): BroadcastScopeCounts {
	const counts: BroadcastScopeCounts = {
		all: broadcasts.length,
		official: 0,
		community: 0,
		mine: 0
	};
	for (const broadcast of broadcasts) {
		if (broadcast.hostUserId) counts.community += 1;
		else counts.official += 1;
		if (currentUserId && broadcast.hostUserId === currentUserId) counts.mine += 1;
	}
	return counts;
}

/** Live first, then scheduled sorted by start time, then published replays. */
export function groupBroadcastsByKind<T extends BroadcastScopeEntry>(
	broadcasts: readonly T[]
): BroadcastGroups<T> {
	return {
		live: broadcasts.filter((broadcast) => broadcast.kind === 'live'),
		scheduled: broadcasts
			.filter((broadcast) => broadcast.kind === 'scheduled')
			.sort(
				(a, b) => new Date(a.scheduledStartAt).getTime() - new Date(b.scheduledStartAt).getTime()
			),
		replays: broadcasts.filter((broadcast) => broadcast.kind === 'published')
	};
}

export function broadcastListNotice(
	created: string | null | undefined,
	updated: string | null | undefined
): BroadcastListNotice {
	if (created) return 'created';
	if (updated) return 'updated';
	return null;
}

export function broadcastListEmptyKind(
	hasQuery: boolean,
	scope: BroadcastScope
): BroadcastListEmptyKind {
	if (hasQuery) return 'search';
	return scope === 'all' || scope === 'mine' ? scope : 'scope';
}
