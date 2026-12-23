import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	HISTORY_SESSION_MERGE_WINDOW_MS,
	formatHistoryDayHeading,
	shouldContinueHistorySession
} from '$lib/features/services/historyPolicy';

describe('history session merge rules', () => {
	const base = {
		chapterId: 'ch-1',
		versionId: 'default',
		endedAt: 1_000_000,
		broadcastId: undefined
	};

	it('continues the same chapter session within the 30 minute merge window', () => {
		assert.equal(
			shouldContinueHistorySession(base, 'ch-1', 'default', undefined, 1_000_000 + 60_000),
			true
		);
		assert.equal(
			shouldContinueHistorySession(
				base,
				'ch-1',
				'default',
				undefined,
				1_000_000 + HISTORY_SESSION_MERGE_WINDOW_MS
			),
			true
		);
	});

	it('starts a new session after the merge window expires', () => {
		assert.equal(
			shouldContinueHistorySession(
				base,
				'ch-1',
				'default',
				undefined,
				1_000_000 + HISTORY_SESSION_MERGE_WINDOW_MS + 1
			),
			false
		);
	});

	it('starts a new session for a different chapter, version, or broadcast', () => {
		assert.equal(
			shouldContinueHistorySession(base, 'ch-2', 'default', undefined, 1_000_000 + 1000),
			false
		);
		assert.equal(
			shouldContinueHistorySession(base, 'ch-1', 'old', undefined, 1_000_000 + 1000),
			false
		);
		assert.equal(
			shouldContinueHistorySession(base, 'ch-1', 'default', 'bc-1', 1_000_000 + 1000),
			false
		);
		assert.equal(
			shouldContinueHistorySession(null, 'ch-1', 'default', undefined, 1_000_000),
			false
		);
	});

	it('continues one replay history record across chapter/item changes', () => {
		const replay = { ...base, broadcastId: 'bc-1' };
		assert.equal(
			shouldContinueHistorySession(replay, 'ch-2', 'old', 'bc-1', 1_000_000 + 1000),
			true
		);
		assert.equal(
			shouldContinueHistorySession(replay, 'ch-2', 'old', 'bc-2', 1_000_000 + 1000),
			false
		);
		assert.equal(
			shouldContinueHistorySession(
				replay,
				'ch-2',
				'old',
				'bc-1',
				1_000_000 + HISTORY_SESSION_MERGE_WINDOW_MS + 1
			),
			false
		);
	});

	it('formats today and yesterday headings in Russian', () => {
		const now = new Date(2026, 10, 28, 15, 0, 0).getTime();
		assert.equal(formatHistoryDayHeading(now - 3600_000, now), 'Сегодня');
		assert.equal(formatHistoryDayHeading(new Date(2026, 10, 27, 22, 0, 0).getTime(), now), 'Вчера');
	});
});
