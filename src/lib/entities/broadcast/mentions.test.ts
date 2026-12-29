import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { broadcastChatMessageHref, mentionMessageIds, messageMentionsName } from './mentions';

describe('broadcast chat mentions', () => {
	it('matches a display name with punctuation after the mention', () => {
		assert.equal(messageMentionsName('Привет @Аня, как дела?', 'Аня'), true);
		assert.equal(messageMentionsName('@A+B работает', 'A+B'), true);
		assert.equal(messageMentionsName('@Аня2 привет', 'Аня'), false);
		assert.equal(messageMentionsName('почта @Аня-тест', 'Аня'), false);
	});

	it('returns ids of messages mentioning the viewer', () => {
		const messages = [
			{ id: '1', body: '@Аня привет' },
			{ id: '2', body: '@Андрей привет' },
			{ id: '3', body: 'текст' },
			{ id: '4', body: 'ок, @Аня.' }
		];
		assert.deepEqual(mentionMessageIds(messages, 'Аня'), ['1', '4']);
		assert.deepEqual(mentionMessageIds(messages, null), []);
	});

	it('builds a chat deep link to the message', () => {
		assert.equal(
			broadcastChatMessageHref('b/1', 'm 1'),
			'/broadcasts/b%2F1?tab=chat&message=m%201'
		);
	});
});
