import test from 'node:test';
import assert from 'node:assert/strict';
import { isHttpError } from '@sveltejs/kit';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';

function state(overrides: Record<string, unknown> = {}) {
	return {
		id: 'b1',
		chapterId: 'c1',
		title: 'Test',
		description: null,
		coverUrl: null,
		volumeCoverUrl: null,
		coverBlurhash: null,
		scheduledStartAt: new Date('2026-01-01T00:00:00Z'),
		startedAt: new Date('2026-01-01T00:00:00Z'),
		endedAt: new Date('2026-01-01T01:00:00Z'),
		saveRecording: false,
		publishAfterEnd: false,
		chatEnabled: true,
		publishedAt: null,
		versionId: null,
		versionTitle: null,
		versionAudioUrl: null,
		versionDurationSeconds: null,
		hostUserId: null,
		hostName: null,
		playbackPositionSeconds: null,
		playbackUpdatedAt: null,
		playbackPlaying: false,
		activeIllustrationId: null,
		chapterTitle: 'Chapter',
		volumeTitle: 'Volume',
		volumeBlurhash: null,
		bookTitle: 'Book',
		audioUrl: '/audio.mp3',
		durationSeconds: 3600,
		volumeId: 'v1',
		bookId: 'bk1',
		...overrides
	} as never;
}

test('hidden ended recording is 404 for guests and subscribers', () => {
	for (const user of [null, { role: 'user' }]) {
		assert.throws(
			() => assertBroadcastVisible(user, state()),
			(e: unknown) => isHttpError(e, 404)
		);
	}
});

test('admins and published replay remain visible', () => {
	assert.doesNotThrow(() => assertBroadcastVisible({ role: 'admin' }, state()));
	assert.doesNotThrow(() => assertBroadcastVisible({ role: 'author' }, state()));
	assert.doesNotThrow(() =>
		assertBroadcastVisible(
			{ role: 'user' },
			state({ saveRecording: true, publishAfterEnd: true, publishedAt: new Date() })
		)
	);
});

test('live and scheduled broadcasts are not hidden by this check', () => {
	assert.doesNotThrow(() =>
		assertBroadcastVisible(
			{ role: 'user' },
			state({ startedAt: null, endedAt: null, scheduledStartAt: new Date(Date.now() + 3_600_000) })
		)
	);
});
