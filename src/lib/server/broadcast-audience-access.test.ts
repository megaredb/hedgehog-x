import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	activeBroadcastParticipantsForViewer,
	type BroadcastParticipant
} from '$lib/server/broadcast-audience';

const participant: BroadcastParticipant = {
	id: 'u-1',
	name: 'Слушатель',
	role: 'user',
	image: null,
	premium: true
};
const now = new Date('2026-01-01T10:00:00Z');

describe('active broadcast participants visibility', () => {
	it('hides participants from guests and users without broadcast access', async () => {
		let accessCalls = 0;
		let loadCalls = 0;
		const deps = {
			hasAccess: async () => {
				accessCalls += 1;
				return false;
			},
			loadParticipants: async () => {
				loadCalls += 1;
				return [participant];
			}
		};
		assert.deepEqual(
			await activeBroadcastParticipantsForViewer(null, 'b-1', now, deps),
			[],
			'guests never get the participant list'
		);
		assert.equal(accessCalls, 0);

		assert.deepEqual(
			await activeBroadcastParticipantsForViewer({ id: 'u-2', role: 'user' }, 'b-1', now, deps),
			[],
			'a signed-in user without subscription access gets no participants'
		);
		assert.equal(accessCalls, 1);
		assert.equal(loadCalls, 0, 'participants are not even queried without access');
	});

	it('returns participants only when hasBroadcastAccess allows the viewer', async () => {
		const seen: string[] = [];
		const participants = await activeBroadcastParticipantsForViewer(
			{ id: 'u-3', role: 'user' },
			'b-1',
			now,
			{
				hasAccess: async (user) => {
					seen.push(user.id);
					return true;
				},
				loadParticipants: async (broadcastId, at) => {
					assert.equal(broadcastId, 'b-1');
					assert.equal(at, now);
					return [participant];
				}
			}
		);
		assert.deepEqual(seen, ['u-3']);
		assert.deepEqual(participants, [participant]);
	});
});
