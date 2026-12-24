import test from 'node:test';
import assert from 'node:assert/strict';
import {
	chatMessageProgramSeconds,
	chatProgramSeconds,
	chatReactionCutoff,
	chatSubscriptionStatus,
	displayBody,
	filterChatMessagesAtProgramTime,
	isChatMessageVisibleAtProgramTime,
	linkFromText,
	linkLabel,
	reactionOptions,
	resolveChatMessageTiming,
	resolvePinnedMessageIdAtProgramTime,
	splitMentions
} from '$lib/entities/broadcast/chat-view';

test('chatSubscriptionStatus requires an active subscription', () => {
	assert.equal(chatSubscriptionStatus(null), 'none');
	assert.equal(chatSubscriptionStatus({ active: false, isLifetime: true }), 'none');
	assert.equal(chatSubscriptionStatus({ active: true, isLifetime: false }), 'active');
	assert.equal(chatSubscriptionStatus({ active: true, isLifetime: true }), 'lifetime');
});

test('splitMentions marks mentions and keeps the rest', () => {
	const pattern = /@admin(?=\s|$)/g;
	assert.deepEqual(splitMentions('привет @admin как дела', pattern), [
		{ text: 'привет ', mention: false },
		{ text: '@admin', mention: true },
		{ text: ' как дела', mention: false }
	]);
	assert.deepEqual(splitMentions('', null), [{ text: '', mention: false }]);
});

test('link helpers extract and strip a URL from a message', () => {
	assert.equal(linkFromText('смотри https://t.me/x?start=1 дальше'), 'https://t.me/x?start=1');
	assert.equal(displayBody('смотри https://t.me/x?start=1'), 'смотри');
	assert.deepEqual(linkLabel('https://www.boosty.to/user'), { host: 'boosty.to', path: '/user' });
});

test('reactionOptions sorts by count', () => {
	assert.deepEqual(reactionOptions({ reactions: { '👍': 1, '❤️': 3, '🔥': 2, '😂': 0 } }), [
		'❤️',
		'🔥',
		'👍',
		'😂'
	]);
});

const startedAt = new Date('2026-06-01T10:00:00.000Z');
const at = (seconds: number, ms = 0) => new Date(startedAt.getTime() + seconds * 1000 + ms);

test('chatProgramSeconds floors wall-clock time since broadcast start', () => {
	assert.equal(chatProgramSeconds(at(12, 900), startedAt), 12);
	assert.equal(chatProgramSeconds(at(12, 900).toISOString(), startedAt.toISOString()), 12);
	assert.equal(chatProgramSeconds(new Date(startedAt.getTime() - 5_000), startedAt), 0);
	assert.equal(chatProgramSeconds(at(5), null), null);
	assert.equal(chatProgramSeconds('not-a-date', startedAt), null);
});

test('recorded chat filter uses createdAt relative to startedAt, not item-local offsetSeconds', () => {
	const messages = [
		{ id: 'early-host', createdAt: at(5), offsetSeconds: 9999 },
		{ id: 'second-boundary', createdAt: at(10, 999), offsetSeconds: 0 },
		{ id: 'next-second', createdAt: at(11), offsetSeconds: 0 }
	];
	assert.deepEqual(
		filterChatMessagesAtProgramTime(messages, startedAt, 10).map((message) => message.id),
		['early-host', 'second-boundary']
	);
	assert.deepEqual(
		filterChatMessagesAtProgramTime(messages, startedAt, 9).map((message) => message.id),
		['early-host']
	);
	assert.deepEqual(
		filterChatMessagesAtProgramTime(
			messages.map((message) => ({ ...message, createdAt: message.createdAt.toISOString() })),
			startedAt.toISOString(),
			10
		).map((message) => message.id),
		['early-host', 'second-boundary']
	);
	// Missing timing metadata never hides messages.
	assert.equal(filterChatMessagesAtProgramTime(messages, null, 0).length, 3);
});

test('pinned message is available only once the message exists in program time', () => {
	const pinned = { createdAt: at(25) };
	assert.equal(isChatMessageVisibleAtProgramTime(pinned, startedAt, 24), false);
	assert.equal(isChatMessageVisibleAtProgramTime(pinned, startedAt, 25), true);
	assert.equal(isChatMessageVisibleAtProgramTime(pinned, startedAt, Number.NaN), true);
});

test('reaction cutoff includes the whole current program second only', () => {
	const cutoff = chatReactionCutoff(startedAt, 10);
	assert.ok(cutoff);
	assert.equal(cutoff.getTime(), at(11).getTime());
	const counted = (elapsedMs: number) =>
		new Date(startedAt.getTime() + elapsedMs).getTime() < cutoff.getTime();
	assert.equal(counted(10_999), true);
	assert.equal(counted(11_000), false);
	assert.equal(chatReactionCutoff(null, 10), null);
	assert.equal(chatReactionCutoff(startedAt, Number.NaN), null);
});

test('recorded message display time falls back to offsetSeconds without startedAt', () => {
	assert.equal(chatMessageProgramSeconds({ createdAt: at(125), offsetSeconds: 3 }, startedAt), 125);
	assert.equal(
		chatMessageProgramSeconds({ createdAt: 'invalid', offsetSeconds: 42 }, startedAt),
		42
	);
	assert.equal(chatMessageProgramSeconds({ createdAt: at(1), offsetSeconds: 1 }, null), 1);
	assert.equal(chatMessageProgramSeconds({ createdAt: 'invalid', offsetSeconds: -5 }, null), 0);
});

test('resolveChatMessageTiming maps program time to chapter audio position', () => {
	const segments = [
		{
			programStartSeconds: 0,
			programEndSeconds: 100,
			audioStartSeconds: 200,
			audioEndSeconds: 300,
			item: { title: 'Глава 1' }
		},
		{
			programStartSeconds: 160,
			programEndSeconds: 260,
			audioStartSeconds: 10,
			audioEndSeconds: 110,
			item: { title: 'Глава 2' }
		}
	];
	assert.deepEqual(
		resolveChatMessageTiming({ createdAt: at(170, 400), offsetSeconds: 0 }, startedAt, segments),
		{ programSeconds: 170, audioSeconds: 20, itemTitle: 'Глава 2' }
	);
	assert.deepEqual(
		resolveChatMessageTiming({ createdAt: at(120), offsetSeconds: 0 }, startedAt, segments),
		{ programSeconds: 120, audioSeconds: null, itemTitle: null }
	);
	assert.deepEqual(
		resolveChatMessageTiming({ createdAt: at(5), offsetSeconds: 0 }, startedAt, null),
		{ programSeconds: 5, audioSeconds: null, itemTitle: null }
	);
});

test('resolveChatMessageTiming accounts for segment playbackRate', () => {
	const segments = [
		{
			programStartSeconds: 0,
			programEndSeconds: 20,
			audioStartSeconds: 0,
			audioEndSeconds: 40,
			playbackRate: 2,
			item: { title: 'Быстрая глава' }
		}
	];
	assert.deepEqual(
		resolveChatMessageTiming({ createdAt: at(5, 500), offsetSeconds: 0 }, startedAt, segments),
		{ programSeconds: 5, audioSeconds: 10, itemTitle: 'Быстрая глава' }
	);
});

test('resolvePinnedMessageIdAtProgramTime picks the latest visible pin action', () => {
	const startedAt = new Date('2026-01-01T10:00:00.000Z');
	const events = [
		{ id: 1, messageId: 'm1', action: 'pin', createdAt: new Date(startedAt.getTime() + 10_000) },
		{ id: 2, messageId: 'm2', action: 'pin', createdAt: new Date(startedAt.getTime() + 40_000) },
		{ id: 3, messageId: 'm2', action: 'unpin', createdAt: new Date(startedAt.getTime() + 70_000) }
	];
	assert.deepEqual(resolvePinnedMessageIdAtProgramTime(events, startedAt, 5), {
		hasEvent: false,
		messageId: null
	});
	assert.equal(resolvePinnedMessageIdAtProgramTime(events, startedAt, 20).messageId, 'm1');
	assert.equal(resolvePinnedMessageIdAtProgramTime(events, startedAt, 60).messageId, 'm2');
	assert.equal(resolvePinnedMessageIdAtProgramTime(events, startedAt, 80).messageId, null);
	assert.equal(resolvePinnedMessageIdAtProgramTime(events, startedAt, 80).hasEvent, true);
});
