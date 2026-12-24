import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchBroadcastReplaySnapshot } from '$lib/features/downloads/model/broadcastReplayService';
import { computeBroadcastReplayRevision } from '$lib/entities/broadcast/replay-snapshot';
import type { BroadcastState } from '$lib/entities/broadcast/domain';

const start = '2026-02-01T18:00:00.000Z';

function makeBroadcast(overrides: Record<string, unknown> = {}) {
	return {
		id: 'b1',
		items: [
			{
				id: 'i1',
				broadcastId: 'b1',
				position: 0,
				chapterId: 'chapter-a',
				versionId: 'default',
				title: 'Chapter A',
				chapterNumber: 1,
				volumeId: 'v1',
				volumeTitle: 'Volume',
				bookId: 'bk1',
				bookTitle: 'Book',
				audioUrl: '/audio/a.mp3',
				durationSeconds: 60,
				createdAt: start
			}
		],
		currentItemId: 'i1',
		programDurationSeconds: 60,
		segments: [
			{
				id: 's1',
				broadcastId: 'b1',
				itemId: 'i1',
				programStartSeconds: 0,
				programEndSeconds: 60,
				audioStartSeconds: 0,
				audioEndSeconds: 60,
				playbackRate: 1,
				createdAt: start
			}
		],
		chapterId: 'chapter-a',
		title: 'Replay',
		description: null,
		coverUrl: null,
		coverBlurhash: null,
		volumeBlurhash: null,
		scheduledStartAt: start,
		startedAt: start,
		endedAt: '2026-02-01T18:01:00.000Z',
		saveRecording: true,
		publishAfterEnd: true,
		chatEnabled: true,
		autoStart: true,
		publishedAt: '2026-02-01T18:02:00.000Z',
		hostUserId: null,
		hostName: null,
		playbackPositionSeconds: null,
		playbackUpdatedAt: null,
		playbackPlaying: false,
		playbackRate: 1,
		activeIllustrationId: null,
		versionId: 'default',
		versionTitle: null,
		chapterTitle: 'Chapter A',
		volumeTitle: 'Volume',
		bookTitle: 'Book',
		audioUrl: '/audio/a.mp3',
		durationSeconds: 60,
		volumeId: 'v1',
		bookId: 'bk1',
		kind: 'published',
		canReplay: true,
		...overrides
	};
}

function message(id: string, index: number) {
	return {
		id,
		userId: 'u1',
		name: 'Listener',
		role: 'user',
		avatar: null,
		body: 'Message ' + index,
		createdAt: new Date(Date.parse(start) + index * 1000).toISOString(),
		offsetSeconds: index,
		subscription: 'active',
		reactions: {},
		myReaction: null,
		taggedIllustrationIds: []
	};
}

function jsonResponse(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' }
	});
}

describe('fetchBroadcastReplaySnapshot', () => {
	it('loads published state and messages into a snapshot in one request', async () => {
		const calls: string[] = [];
		const fetchFn = (async (input: RequestInfo | URL) => {
			calls.push(String(input));
			return jsonResponse({
				broadcast: makeBroadcast(),
				messages: [message('m1', 0), message('m2', 1)],
				pinnedMessage: null,
				chatOpen: true
			});
		}) as typeof fetch;
		const snapshot = await fetchBroadcastReplaySnapshot('b1', { fetchFn });
		assert.equal(calls.length, 1);
		assert.equal(calls[0], '/api/broadcasts/b1/state?limit=200');
		assert.equal(snapshot.broadcastId, 'b1');
		assert.equal(snapshot.messages.length, 2);
		assert.equal(snapshot.messages[0].id, 'm1');
		assert.equal(snapshot.chatTruncated, undefined);
		assert.deepEqual(
			snapshot.audioFiles.map((file) => file.key),
			['chapter-a']
		);
		assert.equal(snapshot.revision, computeBroadcastReplayRevision(snapshot));
		assert.equal(
			snapshot.revision,
			computeBroadcastReplayRevision(makeBroadcast() as unknown as BroadcastState)
		);
	});

	it('paginates older chat pages from the oldest loaded message without duplicates', async () => {
		const newest = Array.from({ length: 200 }, (_, index) => message('m' + (index + 2), index + 2));
		const calls: string[] = [];
		const fetchFn = (async (input: RequestInfo | URL) => {
			const url = String(input);
			calls.push(url);
			if (url.includes('/state')) {
				return jsonResponse({
					broadcast: makeBroadcast(),
					messages: newest,
					pinnedMessage: null,
					chatOpen: true
				});
			}
			assert.match(url, /^\/api\/broadcasts\/b1\/messages\?before=/);
			assert.match(url, /beforeId=m2/);
			return jsonResponse({ messages: [message('m0', 0), message('m1', 1)], hasMore: false });
		}) as typeof fetch;
		const snapshot = await fetchBroadcastReplaySnapshot('b1', { fetchFn });
		assert.equal(calls.length, 2);
		assert.equal(snapshot.messages.length, 202);
		assert.equal(snapshot.messages[0].id, 'm0');
		assert.equal(snapshot.messages[1].id, 'm1');
		assert.equal(snapshot.messages.at(-1)?.id, 'm201');
		assert.equal(snapshot.chatTruncated, undefined);
	});

	it('bounds the snapshot chat and marks truncation only when messages remain', async () => {
		const newest = Array.from({ length: 200 }, (_, index) =>
			message('m' + (index + 30), index + 30)
		);
		const older = Array.from({ length: 30 }, (_, index) => message('m' + index, index));
		const fetchFn = (async (input: RequestInfo | URL) => {
			if (String(input).includes('/state')) {
				return jsonResponse({
					broadcast: makeBroadcast(),
					messages: newest,
					chatOpen: true
				});
			}
			return jsonResponse({ messages: older, hasMore: true });
		}) as typeof fetch;
		const snapshot = await fetchBroadcastReplaySnapshot('b1', { fetchFn, maxMessages: 210 });
		assert.equal(snapshot.messages.length, 210);
		assert.equal(snapshot.messages[0].id, 'm20');
		assert.equal(snapshot.messages.at(-1)?.id, 'm229');
		assert.equal(snapshot.chatTruncated, true);
	});

	it('rejects a non-published broadcast and surfaces API errors', async () => {
		const nonPublished = (async () =>
			jsonResponse({ broadcast: makeBroadcast({ kind: 'live' }), messages: [] })) as typeof fetch;
		await assert.rejects(
			fetchBroadcastReplaySnapshot('b1', { fetchFn: nonPublished }),
			/опубликованных/
		);
		const denied = (async () =>
			jsonResponse({ message: 'Нужна активная подписка' }, 403)) as typeof fetch;
		await assert.rejects(
			fetchBroadcastReplaySnapshot('b1', { fetchFn: denied }),
			/Нужна активная подписка/
		);
	});
});
