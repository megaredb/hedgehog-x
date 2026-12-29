import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { BroadcastChatRowMessage } from '$lib/entities/broadcast';
import { mentionMessageIds, mentionNamePattern, selectedMessagesText } from './chatListHelpers';

function message(id: string, body: string): BroadcastChatRowMessage {
	return {
		id,
		userId: 'u-' + id,
		name: 'Автор ' + id,
		avatar: null,
		body,
		createdAt: '2026-12-24T18:00:00+03:00',
		offsetSeconds: 0
	};
}

describe('mentionNamePattern', () => {
	it('returns null for empty names', () => {
		assert.equal(mentionNamePattern(''), null);
		assert.equal(mentionNamePattern('   '), null);
		assert.equal(mentionNamePattern(null), null);
	});

	it('escapes regex special characters in the name', () => {
		const pattern = mentionNamePattern('a+b');
		assert.ok(pattern);
		assert.equal(pattern.test('@a+b привет'), true);
		assert.equal(pattern.test('@aab привет'), false);
	});
});

describe('mentionMessageIds', () => {
	const messages = [
		message('1', 'Привет @Аня!'),
		message('2', '@Аня, как дела?'),
		message('3', '@Аня1 не считается'),
		message('4', '@Аня'),
		message('5', 'просто текст'),
		message('6', '@A+B привет')
	];

	it('finds mentions followed by punctuation or whitespace', () => {
		assert.deepEqual(mentionMessageIds(messages, ' Аня '), ['1', '2', '4']);
		assert.deepEqual(mentionMessageIds(messages, 'A+B'), ['6']);
	});

	it('returns nothing without a current user name', () => {
		assert.deepEqual(mentionMessageIds(messages, null), []);
		assert.deepEqual(mentionMessageIds(messages, '  '), []);
	});
});

describe('selectedMessagesText', () => {
	const messages = [
		message('1', 'первое'),
		message('2', ''),
		message('3', 'третье'),
		message('4', 'четвёртое')
	];

	it('joins selected bodies in visible order and skips empty ones', () => {
		assert.equal(selectedMessagesText(messages, ['4', '2', '1']), 'первое\nчетвёртое');
	});

	it('returns an empty string for no selection', () => {
		assert.equal(selectedMessagesText(messages, []), '');
	});
});
