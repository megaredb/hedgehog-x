import assert from 'node:assert/strict';
import test from 'node:test';
import {
	DEFAULT_REACTION_EMOJIS,
	activeReactionsSelectedFirst,
	emojiOnlyGraphemes,
	extractEmojisFromText,
	gifPackCover,
	reactionEmojisSelectedFirst,
	recentEmojisFromSentBodies,
	stickerPackCover,
	type BroadcastGifPack,
	type BroadcastStickerPack
} from '$lib/entities/broadcast/chat-assets';

test('extractEmojisFromText keeps joined and variation-selector emoji as one grapheme', () => {
	assert.deepEqual(extractEmojisFromText('Привет 👋❤️ и семья 👨‍👩‍👧‍👦'), ['👋', '❤️', '👨‍👩‍👧‍👦']);
});

test('recentEmojisFromSentBodies uses only sent text, newest message first, deduplicated', () => {
	assert.deepEqual(recentEmojisFromSentBodies(['старое 🔥', 'привет 👋', 'снова 🔥 и 😂'], 24), [
		'🔥',
		'😂',
		'👋'
	]);
});

test('default reaction emoji list matches Telegram-style quick row', () => {
	assert.deepEqual(DEFAULT_REACTION_EMOJIS.slice(0, 7), ['🔥', '👌', '🤣', '🤯', '🤝', '❤️', '👍']);
	assert.ok(DEFAULT_REACTION_EMOJIS.length >= 20);
});

test('emojiOnlyGraphemes detects only-emoji messages and permits whitespace between emoji', () => {
	assert.deepEqual(emojiOnlyGraphemes('😀😀'), ['😀', '😀']);
	assert.deepEqual(emojiOnlyGraphemes(' 😀 ❤️ '), ['😀', '❤️']);
	assert.equal(emojiOnlyGraphemes('привет 😀'), null);
	assert.equal(emojiOnlyGraphemes('обычное сообщение'), null);
	assert.equal(emojiOnlyGraphemes(''), null);
});

test('selected reaction moves first and keeps admin order for the rest', () => {
	const source = ['🔥', '👌', '🤣', '🤯'];
	assert.deepEqual(reactionEmojisSelectedFirst(source, '🤯'), ['🤯', '🔥', '👌', '🤣']);
	assert.deepEqual(reactionEmojisSelectedFirst(source, '🔥'), source);
	assert.deepEqual(reactionEmojisSelectedFirst(source, null), source);
	assert.deepEqual(reactionEmojisSelectedFirst(source, 'missing'), source);
	assert.deepEqual(source, ['🔥', '👌', '🤣', '🤯']);
});

test('active reactions put my chosen emoji first, then sort by count', () => {
	assert.deepEqual(activeReactionsSelectedFirst({ '🔥': 3, '👌': 2, '🤯': 1 }, '🤯'), [
		['🤯', 1],
		['🔥', 3],
		['👌', 2]
	]);
	assert.deepEqual(activeReactionsSelectedFirst({ '🔥': 3, '👌': 2 }, null), [
		['🔥', 3],
		['👌', 2]
	]);
	assert.deepEqual(activeReactionsSelectedFirst({ '🔥': 0 }, '🔥'), []);
});

test('pack covers prefer explicit cover, then active item, then first item', () => {
	const sticker = (id: string, isActive: boolean) =>
		({ id, isActive }) as unknown as BroadcastStickerPack['stickers'][number];
	const stickers = (items: BroadcastStickerPack['stickers'], coverStickerId: string | null) =>
		({ stickers: items, coverStickerId }) as BroadcastStickerPack;
	assert.equal(stickerPackCover(stickers([sticker('a', true), sticker('b', true)], 'b'))?.id, 'b');
	assert.equal(
		stickerPackCover(stickers([sticker('a', false), sticker('b', true)], 'missing'))?.id,
		'b'
	);
	assert.equal(
		stickerPackCover(stickers([sticker('a', false), sticker('b', false)], null))?.id,
		'a'
	);
	assert.equal(stickerPackCover(stickers([], null)), null);

	const gif = (id: string, isActive: boolean) =>
		({ id, isActive }) as unknown as BroadcastGifPack['gifs'][number];
	const gifs = (items: BroadcastGifPack['gifs'], coverGifId: string | null) =>
		({ gifs: items, coverGifId }) as BroadcastGifPack;
	assert.equal(gifPackCover(gifs([gif('a', true), gif('b', true)], 'b'))?.id, 'b');
	assert.equal(gifPackCover(gifs([gif('a', false), gif('b', true)], null))?.id, 'b');
	assert.equal(gifPackCover(gifs([gif('a', false)], null))?.id, 'a');
	assert.equal(gifPackCover(gifs([], null)), null);
});
