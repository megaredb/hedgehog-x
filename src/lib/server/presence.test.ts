import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESENCE_TTL_MS, PRESENCE_TITLE_MAX } from '$lib/presence';
import {
	getPresenceSummary,
	getRegisteredPresence,
	presenceEntryCount,
	resetPresence,
	touchPresence
} from './presence';

test('counts an anonymous visitor once across tabs and reports listeners', () => {
	resetPresence();
	touchPresence({
		anonymousId: 'anon-1',
		clientId: 'tab-1',
		track: { title: 'Глава 1', kind: 'chapter', isPlaying: false },
		now: 1_000
	});
	touchPresence({
		anonymousId: 'anon-1',
		clientId: 'tab-2',
		track: { title: 'Глава 1', kind: 'chapter', isPlaying: true },
		now: 1_100
	});
	assert.deepEqual(getPresenceSummary(1_200), { total: 1, registered: 0, listening: 1 });

	touchPresence({
		anonymousId: 'anon-2',
		clientId: 'tab-1',
		track: { title: 'Эфир', kind: 'broadcast', isPlaying: false },
		now: 1_200
	});
	assert.deepEqual(getPresenceSummary(1_300), { total: 2, registered: 0, listening: 1 });
});

test('registered user wins over the anonymous cookie and is not double-counted', () => {
	resetPresence();
	touchPresence({
		anonymousId: 'anon-1',
		clientId: 'tab-1',
		track: { title: 'Глава 1', kind: 'chapter', isPlaying: true },
		now: 1_000
	});
	touchPresence({
		userId: 'user-1',
		anonymousId: 'anon-1',
		clientId: 'tab-1',
		track: { title: 'Глава 2', kind: 'chapter', isPlaying: true },
		now: 1_100
	});

	assert.deepEqual(getPresenceSummary(1_200), { total: 1, registered: 1, listening: 1 });
	const users = getRegisteredPresence(1_200);
	assert.deepEqual(Object.keys(users), ['user-1']);
	assert.equal(users['user-1']?.listening, true);
	assert.deepEqual(users['user-1']?.track, {
		title: 'Глава 2',
		kind: 'chapter',
		isPlaying: true
	});
});

test('entries expire after the TTL and a heartbeat extends the window', () => {
	resetPresence();
	touchPresence({ anonymousId: 'anon-1', clientId: 'tab-1', now: 5_000 });
	assert.equal(getPresenceSummary(5_000 + PRESENCE_TTL_MS - 1).total, 1);
	assert.equal(getPresenceSummary(5_000 + PRESENCE_TTL_MS).total, 0);

	touchPresence({ anonymousId: 'anon-1', clientId: 'tab-1', now: 7_000 });
	assert.deepEqual(getPresenceSummary(7_000), { total: 1, registered: 0, listening: 0 });
	assert.equal(getPresenceSummary(7_000 + PRESENCE_TTL_MS - 1).total, 1);
	assert.equal(getPresenceSummary(7_000 + PRESENCE_TTL_MS).total, 0);
	assert.equal(presenceEntryCount(), 0);
});

test('admin view prefers the freshest playing tab, then falls back to a paused track', () => {
	resetPresence();
	touchPresence({
		userId: 'user-1',
		clientId: 'tab-1',
		track: { title: 'Старый', kind: 'chapter', isPlaying: true },
		now: 1_000
	});
	touchPresence({
		userId: 'user-1',
		clientId: 'tab-2',
		track: { title: 'Пауза', kind: 'chapter', isPlaying: false },
		now: 1_200
	});
	let state = getRegisteredPresence(1_300)['user-1'];
	assert.equal(state?.listening, true);
	assert.equal(state?.track?.title, 'Старый');
	assert.equal(state?.lastSeenAt, 1_200);

	touchPresence({
		userId: 'user-1',
		clientId: 'tab-3',
		track: { title: 'Новый', kind: 'clip', isPlaying: true },
		now: 1_400
	});
	state = getRegisteredPresence(1_500)['user-1'];
	assert.equal(state?.listening, true);
	assert.equal(state?.track?.title, 'Новый');
	assert.equal(state?.track?.kind, 'clip');
	assert.equal(state?.lastSeenAt, 1_400);

	resetPresence();
	touchPresence({
		userId: 'user-2',
		clientId: 'tab-1',
		track: { title: 'На паузе', kind: 'broadcast', isPlaying: false },
		now: 1_000
	});
	touchPresence({ anonymousId: 'anon-1', clientId: 'tab-1', now: 1_000 });
	const users = getRegisteredPresence(1_100);
	assert.deepEqual(Object.keys(users), ['user-2']);
	assert.equal(users['user-2']?.listening, false);
	assert.equal(users['user-2']?.track?.title, 'На паузе');
});

test('normalizes titles and drops empty or malformed tracks', () => {
	resetPresence();
	touchPresence({
		userId: 'user-1',
		clientId: 'tab-1',
		track: { title: '  ', kind: 'chapter', isPlaying: true },
		now: 1_000
	});
	assert.equal(getRegisteredPresence(1_000)['user-1']?.track, null);
	assert.equal(getPresenceSummary(1_000).listening, 0);

	const longTitle = 'я'.repeat(PRESENCE_TITLE_MAX + 50);
	touchPresence({
		userId: 'user-1',
		clientId: 'tab-1',
		track: { title: `  ${longTitle}  `, kind: 'chapter', isPlaying: true },
		now: 1_100
	});
	assert.equal(getRegisteredPresence(1_100)['user-1']?.track?.title.length, PRESENCE_TITLE_MAX);
});

test('bounds stored entries for rotating anonymous ids', () => {
	resetPresence();
	for (let i = 0; i < 5_050; i += 1) {
		touchPresence({
			anonymousId: `anon-${i.toString(36)}`,
			clientId: 'tab-1',
			now: 1_000
		});
	}
	assert.ok(presenceEntryCount() <= 5_000);
	assert.ok(getPresenceSummary(1_100).total <= 5_000);
});
