import test from 'node:test';
import assert from 'node:assert/strict';
import { displayBody, linkFromText, linkLabel, reactionOptions, splitMentions } from './chat-view';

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
