import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS,
	broadcastKind,
	broadcastPlaybackPosition,
	canReplay,
	resolveLiveBroadcastResumeOffset,
	validateBroadcastScheduledStart,
	validateChatBody,
	type BroadcastState
} from '$lib/entities/broadcast/domain';

const base: BroadcastState = {
	id: 'b1',
	items: [],
	currentItemId: null,
	programDurationSeconds: 3600,
	segments: [],
	chapterId: 'c1',
	title: 'Test',
	description: null,
	coverUrl: null,
	coverBlurhash: null,
	volumeBlurhash: null,
	scheduledStartAt: new Date('2026-01-01T10:00:00Z'),
	startedAt: null,
	endedAt: null,
	saveRecording: true,
	publishAfterEnd: true,
	chatEnabled: true,
	autoStart: true,
	publishedAt: null,
	versionId: 'default',
	versionTitle: null,
	hostUserId: null,
	hostName: null,
	playbackPositionSeconds: null,
	playbackUpdatedAt: null,
	playbackPlaying: false,
	playbackRate: 1,
	activeIllustrationId: null,
	chapterTitle: 'Chapter',
	volumeTitle: 'Volume',
	bookTitle: 'Book',
	audioUrl: '/audio.mp3',
	durationSeconds: 3600,
	volumeId: 'v1',
	bookId: 'book1'
};

describe('host-controlled playback', () => {
	const startedAt = new Date('2026-01-01T10:00:00Z');
	const hostState: BroadcastState = {
		...base,
		startedAt,
		hostUserId: 'host-1',
		hostName: 'Host',
		playbackPositionSeconds: 30,
		playbackUpdatedAt: new Date('2026-01-01T10:00:30Z'),
		playbackPlaying: true
	};

	it('advances position only while the host is playing', () => {
		const now = new Date('2026-01-01T10:01:00Z');
		assert.equal(broadcastPlaybackPosition(hostState, now), 60);
		assert.equal(broadcastKind(hostState, now), 'live');
		const paused = { ...hostState, playbackPlaying: false };
		assert.equal(broadcastPlaybackPosition(paused, now), 30);
		assert.equal(broadcastKind(paused, now), 'live');
	});

	it('keeps a host broadcast live at the last item end until manual end', () => {
		const nearEnd: BroadcastState = {
			...hostState,
			playbackPositionSeconds: 3590,
			playbackUpdatedAt: new Date('2026-01-01T10:59:50Z')
		};
		assert.equal(broadcastKind(nearEnd, new Date('2026-01-01T10:59:55Z')), 'live');
		assert.equal(broadcastKind(nearEnd, new Date('2026-01-01T11:00:20Z')), 'live');
		assert.equal(broadcastPlaybackPosition(nearEnd, new Date('2026-01-01T11:00:20Z')), 3600);
		assert.equal(broadcastKind({ ...nearEnd, endedAt: new Date() }), 'ended');
	});
});

describe('resolveLiveBroadcastResumeOffset', () => {
	const startedAt = Date.parse('2026-01-01T10:00:00Z');
	const playbackUpdatedAt = Date.parse('2026-01-01T10:00:30Z');
	const now = Date.parse('2026-01-01T10:01:00Z');

	it('returns null for non-live tracks and for the broadcast host', () => {
		assert.equal(resolveLiveBroadcastResumeOffset(null, now), null);
		assert.equal(
			resolveLiveBroadcastResumeOffset(
				{ broadcastLive: false, broadcastHost: false, broadcastStartedAt: startedAt },
				now
			),
			null
		);
		assert.equal(
			resolveLiveBroadcastResumeOffset(
				{
					broadcastLive: true,
					broadcastHost: true,
					broadcastStartedAt: startedAt,
					broadcastPlaybackPosition: 900,
					broadcastPlaybackUpdatedAt: playbackUpdatedAt,
					broadcastPlaybackPlaying: false,
					duration: 3600
				},
				now
			),
			null
		);
	});

	it('uses host playback position and elapsed time when playing for listeners', () => {
		assert.equal(
			resolveLiveBroadcastResumeOffset(
				{
					broadcastLive: true,
					broadcastHost: false,
					broadcastStartedAt: startedAt,
					broadcastPlaybackPosition: 900,
					broadcastPlaybackUpdatedAt: playbackUpdatedAt,
					broadcastPlaybackPlaying: true,
					duration: 3600
				},
				now
			),
			930
		);
	});

	it('keeps fixed host playback position when paused', () => {
		assert.equal(
			resolveLiveBroadcastResumeOffset(
				{
					broadcastLive: true,
					broadcastHost: false,
					broadcastStartedAt: startedAt,
					broadcastPlaybackPosition: 900,
					broadcastPlaybackUpdatedAt: playbackUpdatedAt,
					broadcastPlaybackPlaying: false,
					duration: 3600
				},
				now
			),
			900
		);
	});

	it('falls back to startedAt with clockSkewMs and duration bounds for official live', () => {
		assert.equal(
			resolveLiveBroadcastResumeOffset(
				{
					broadcastLive: true,
					broadcastHost: false,
					broadcastStartedAt: startedAt,
					clockSkewMs: 5000,
					duration: 3600
				},
				now
			),
			55
		);
		assert.equal(
			resolveLiveBroadcastResumeOffset(
				{
					broadcastLive: true,
					broadcastHost: false,
					broadcastStartedAt: startedAt,
					duration: 30
				},
				now
			),
			null
		);
	});
});

describe('broadcast state and chat guard', () => {
	it('derives scheduled, live, ended and published states', () => {
		assert.equal(broadcastKind(base, new Date('2026-01-01T09:59:00Z')), 'scheduled');
		assert.equal(
			broadcastKind(
				{ ...base, startedAt: new Date('2026-01-01T10:00:00Z') },
				new Date('2026-01-01T10:01:00Z')
			),
			'live'
		);
		assert.equal(
			broadcastKind({
				...base,
				startedAt: new Date('2026-01-01T10:00:00Z'),
				endedAt: new Date('2026-01-01T10:30:00Z')
			}),
			'ended'
		);
		assert.equal(
			broadcastKind({
				...base,
				startedAt: new Date('2026-01-01T10:00:00Z'),
				endedAt: new Date('2026-01-01T10:30:00Z'),
				publishedAt: new Date('2026-01-01T10:30:00Z')
			}),
			'published'
		);
	});

	it('requires a saved and published recording for replay', () => {
		const ended = { ...base, startedAt: new Date(), endedAt: new Date(), publishedAt: new Date() };
		assert.equal(canReplay(ended), true);
		assert.equal(canReplay({ ...ended, saveRecording: false }), false);
		assert.equal(canReplay({ ...ended, publishedAt: null }), false);
	});

	it('allows only approved chat links', () => {
		assert.equal(
			validateChatBody('Привет! https://t.me/hedgehoginc', 'hedgehog-inc.one'),
			'Привет! https://t.me/hedgehoginc'
		);
		assert.equal(
			validateChatBody('https://boosty.to/hedgehoginc', 'hedgehog-inc.one'),
			'https://boosty.to/hedgehoginc'
		);
		assert.equal(
			validateChatBody('https://hedgehog-inc.one/books', 'hedgehog-inc.one'),
			'https://hedgehog-inc.one/books'
		);
		assert.equal(validateChatBody('https://evil.example/phish', 'hedgehog-inc.one'), null);
		assert.equal(validateChatBody('https://t.me.evil.example/phish', 'hedgehog-inc.one'), null);
	});

	it('rejects empty, oversized and control-character messages', () => {
		assert.equal(validateChatBody('', 'hedgehog-inc.one'), null);
		assert.equal(validateChatBody('x'.repeat(501), 'hedgehog-inc.one'), null);
		assert.equal(validateChatBody('ok\u0000message', 'hedgehog-inc.one'), 'okmessage');
	});

	it('requires broadcast start time to be strictly in the future unless allowPast is set', () => {
		const nowMs = Date.parse('2026-12-13T14:43:19.000Z');
		assert.ok(validateBroadcastScheduledStart(null, { nowMs }));
		assert.ok(validateBroadcastScheduledStart(new Date('invalid'), { nowMs }));
		assert.ok(validateBroadcastScheduledStart(new Date(nowMs - 60_000), { nowMs }));
		assert.ok(validateBroadcastScheduledStart(new Date(nowMs), { nowMs }));
		assert.equal(validateBroadcastScheduledStart(new Date(nowMs + 1), { nowMs }), null);
		assert.equal(
			validateBroadcastScheduledStart(new Date(nowMs + 60_000), {
				nowMs,
				maxDays: MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS
			}),
			null
		);
		assert.ok(
			validateBroadcastScheduledStart(
				new Date(nowMs + MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS * 24 * 60 * 60 * 1000 + 1),
				{ nowMs, maxDays: MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS }
			)
		);
		assert.equal(
			validateBroadcastScheduledStart(new Date(nowMs - 86_400_000), {
				nowMs,
				allowPast: true
			}),
			null
		);
	});
});
