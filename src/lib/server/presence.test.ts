import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESENCE_TTL_MS, PRESENCE_TITLE_MAX } from '$lib/shared/lib/presence';
import {
	collectRegisteredPresence,
	normalizePresenceClientId,
	normalizePresenceTrack,
	presenceIdentityOf,
	presenceKeyOf,
	summarizePresenceEntries,
	type PresenceSnapshotEntry
} from '$lib/server/presence-core';

function entry(overrides: Partial<PresenceSnapshotEntry>): PresenceSnapshotEntry {
	return {
		userId: null,
		anonymousId: null,
		lastSeenAt: 0,
		track: null,
		...overrides
	};
}

test('counts an anonymous visitor once across tabs and reports listeners', () => {
	const entries = [
		entry({
			anonymousId: 'anon-1',
			lastSeenAt: 1_000,
			track: { title: 'Глава 1', kind: 'chapter', isPlaying: false }
		}),
		entry({
			anonymousId: 'anon-1',
			lastSeenAt: 1_100,
			track: { title: 'Глава 1', kind: 'chapter', isPlaying: true }
		})
	];
	assert.deepEqual(summarizePresenceEntries(entries, 1_200), {
		total: 1,
		registered: 0,
		listening: 1
	});
	entries.push(
		entry({
			anonymousId: 'anon-2',
			lastSeenAt: 1_200,
			track: { title: 'Эфир', kind: 'broadcast', isPlaying: false }
		})
	);
	assert.deepEqual(summarizePresenceEntries(entries, 1_300), {
		total: 2,
		registered: 0,
		listening: 1
	});
});

test('registered identity and anonymous cookies stay distinct; summaries count each person once', () => {
	const entries = [
		entry({
			userId: 'user-1',
			lastSeenAt: 1_100,
			track: { title: 'Глава 2', kind: 'chapter', isPlaying: true }
		}),
		entry({
			anonymousId: 'anon-1',
			lastSeenAt: 1_000,
			track: { title: 'Глава 1', kind: 'chapter', isPlaying: true }
		})
	];
	assert.equal(presenceKeyOf('user-1', 'anon-1', 'tab-1'), 'u:user-1:tab-1');
	assert.equal(presenceKeyOf(null, 'anon-1', 'tab-1'), 'a:anon-1:tab-1');
	assert.equal(presenceIdentityOf(null, 'anon-1'), 'a:anon-1');
	assert.deepEqual(summarizePresenceEntries(entries, 1_200), {
		total: 2,
		registered: 1,
		listening: 2
	});
});

test('entries expire after the TTL and a heartbeat extends the window', () => {
	const entries = [entry({ anonymousId: 'anon-1', lastSeenAt: 5_000 })];
	assert.equal(summarizePresenceEntries(entries, 5_000 + PRESENCE_TTL_MS - 1).total, 1);
	assert.equal(summarizePresenceEntries(entries, 5_000 + PRESENCE_TTL_MS).total, 0);
	entries[0].lastSeenAt = 7_000;
	assert.deepEqual(summarizePresenceEntries(entries, 7_000), {
		total: 1,
		registered: 0,
		listening: 0
	});
	assert.equal(summarizePresenceEntries(entries, 7_000 + PRESENCE_TTL_MS - 1).total, 1);
	assert.equal(summarizePresenceEntries(entries, 7_000 + PRESENCE_TTL_MS).total, 0);
});

test('admin view prefers the freshest playing tab, then falls back to a paused track', () => {
	const entries = [
		entry({
			userId: 'user-1',
			lastSeenAt: 1_000,
			track: { title: 'Старый', kind: 'chapter', isPlaying: true }
		}),
		entry({
			userId: 'user-1',
			lastSeenAt: 1_200,
			track: { title: 'Пауза', kind: 'chapter', isPlaying: false }
		})
	];
	let state = collectRegisteredPresence(entries, 1_300)['user-1'];
	assert.equal(state?.listening, true);
	assert.equal(state?.track?.title, 'Старый');
	assert.equal(state?.lastSeenAt, 1_200);
	entries.push(
		entry({
			userId: 'user-1',
			lastSeenAt: 1_400,
			track: { title: 'Новый', kind: 'clip', isPlaying: true }
		})
	);
	state = collectRegisteredPresence(entries, 1_500)['user-1'];
	assert.equal(state?.listening, true);
	assert.equal(state?.track?.title, 'Новый');
	assert.equal(state?.track?.kind, 'clip');
	assert.equal(state?.lastSeenAt, 1_400);
});

test('normalizes titles and client ids and drops malformed tracks', () => {
	const entries = [
		entry({
			userId: 'user-1',
			lastSeenAt: 1_000,
			track: normalizePresenceTrack({ title: '  ', kind: 'chapter', isPlaying: true })
		})
	];
	assert.equal(collectRegisteredPresence(entries, 1_000)['user-1']?.track, null);
	assert.equal(summarizePresenceEntries(entries, 1_000).listening, 0);
	const longTitle = 'я'.repeat(PRESENCE_TITLE_MAX + 50);
	entries[0].track = normalizePresenceTrack({
		title: `  ${longTitle}  `,
		kind: 'chapter',
		isPlaying: true
	});
	assert.equal(
		collectRegisteredPresence(entries, 1_100)['user-1']?.track?.title.length,
		PRESENCE_TITLE_MAX
	);
	assert.equal(normalizePresenceClientId('  '), 'default');
	assert.equal(normalizePresenceClientId('x'.repeat(100)).length, 64);
});
