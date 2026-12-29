import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	broadcastListEmptyKind,
	broadcastListNotice,
	broadcastMatchesScope,
	countBroadcastsByScope,
	groupBroadcastsByKind,
	normalizeBroadcastScope,
	resolveBroadcastScope,
	type BroadcastScopeEntry
} from '$lib/features/broadcasts/ui/list-parts/broadcast-list';

const make = (
	id: string,
	kind: string,
	hostUserId: string | null,
	scheduledStartAt = '2026-12-24T10:00:00.000Z'
): BroadcastScopeEntry & { id: string } => ({
	id,
	kind,
	hostUserId,
	scheduledStartAt
});

const broadcasts = [
	make('live-official', 'live', null),
	make('scheduled-b', 'scheduled', 'user-1', '2026-12-26T10:00:00.000Z'),
	make('scheduled-a', 'scheduled', null, '2026-12-25T10:00:00.000Z'),
	make('replay-official', 'published', null),
	make('replay-community', 'published', 'user-1'),
	make('replay-other', 'published', 'user-2')
];

describe('broadcast list scopes', () => {
	it('normalizes unknown and missing scope values to all', () => {
		assert.equal(normalizeBroadcastScope(null), 'all');
		assert.equal(normalizeBroadcastScope('nope'), 'all');
		assert.equal(normalizeBroadcastScope('community'), 'community');
	});

	it('hides mine from guests and falls back to all', () => {
		assert.equal(resolveBroadcastScope('mine', null), 'all');
		assert.equal(resolveBroadcastScope('mine', 'user-1'), 'mine');
		assert.equal(resolveBroadcastScope('official', null), 'official');
	});

	it('matches scopes by host', () => {
		assert.equal(broadcastMatchesScope(make('a', 'live', null), 'official', 'user-1'), true);
		assert.equal(broadcastMatchesScope(make('a', 'live', null), 'community', 'user-1'), false);
		assert.equal(broadcastMatchesScope(make('a', 'live', 'user-1'), 'community', 'user-1'), true);
		assert.equal(broadcastMatchesScope(make('a', 'live', 'user-1'), 'mine', 'user-1'), true);
		assert.equal(broadcastMatchesScope(make('a', 'live', 'user-2'), 'mine', 'user-1'), false);
		assert.equal(broadcastMatchesScope(make('a', 'live', 'user-2'), 'all', null), true);
	});

	it('counts all, official, community and mine without counting guests as mine', () => {
		assert.deepEqual(countBroadcastsByScope(broadcasts, 'user-1'), {
			all: 6,
			official: 3,
			community: 3,
			mine: 2
		});
		assert.deepEqual(countBroadcastsByScope(broadcasts, null), {
			all: 6,
			official: 3,
			community: 3,
			mine: 0
		});
	});

	it('groups by kind and sorts scheduled broadcasts by start date', () => {
		const groups = groupBroadcastsByKind(broadcasts);
		assert.deepEqual(
			groups.live.map((item) => item.id),
			['live-official']
		);
		assert.deepEqual(
			groups.scheduled.map((item) => item.id),
			['scheduled-a', 'scheduled-b']
		);
		assert.deepEqual(
			groups.replays.map((item) => item.id),
			['replay-official', 'replay-community', 'replay-other']
		);
	});

	it('prefers the created notice over updated and returns null when neither is set', () => {
		assert.equal(broadcastListNotice('1', null), 'created');
		assert.equal(broadcastListNotice(null, '1'), 'updated');
		assert.equal(broadcastListNotice('', ''), null);
	});

	it('selects the empty state by query and scope', () => {
		assert.equal(broadcastListEmptyKind(true, 'mine'), 'search');
		assert.equal(broadcastListEmptyKind(false, 'all'), 'all');
		assert.equal(broadcastListEmptyKind(false, 'mine'), 'mine');
		assert.equal(broadcastListEmptyKind(false, 'community'), 'scope');
		assert.equal(broadcastListEmptyKind(false, 'official'), 'scope');
	});
});
