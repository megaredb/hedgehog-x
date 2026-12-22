import assert from 'node:assert/strict';
import test from 'node:test';
import {
	DEFAULT_REACTION_EMOJIS,
	extractEmojisFromText,
	recentEmojisFromSentBodies
} from './chat-assets';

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
