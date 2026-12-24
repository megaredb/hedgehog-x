import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	extractTelegramDiscussion,
	telegramDiscussionWebUrl
} from '$lib/shared/lib/utils/telegram';

describe('extractTelegramDiscussion', () => {
	it('parses standard t.me and telegram.me post URLs', () => {
		assert.equal(
			extractTelegramDiscussion('https://t.me/hedgehogincoverlord/123'),
			'hedgehogincoverlord/123'
		);
		assert.equal(
			extractTelegramDiscussion('http://t.me/hedgehog_inc/42?single'),
			'hedgehog_inc/42'
		);
		assert.equal(
			extractTelegramDiscussion('https://telegram.me/hedgehog_inc/99?comment=5'),
			'hedgehog_inc/99'
		);
		assert.equal(extractTelegramDiscussion('t.me/hedgehog_inc/7'), 'hedgehog_inc/7');
	});

	it('parses bare channel/post paths', () => {
		assert.equal(extractTelegramDiscussion('hedgehog_inc/55'), 'hedgehog_inc/55');
		assert.equal(extractTelegramDiscussion('@hedgehog_inc/55'), 'hedgehog_inc/55');
	});

	it('rejects private channel /c/ links, forum topic links, and foreign URLs', () => {
		assert.equal(extractTelegramDiscussion('https://t.me/c/1234567890/42'), null);
		assert.equal(extractTelegramDiscussion('https://t.me/hedgehog_inc/5/123'), null);
		assert.equal(extractTelegramDiscussion('https://example.com/posts/123'), null);
		assert.equal(extractTelegramDiscussion('https://t.me/hedgehog_inc'), null);
		assert.equal(extractTelegramDiscussion(''), null);
		assert.equal(extractTelegramDiscussion(null), null);
	});

	it('builds canonical web URL from discussion', () => {
		assert.equal(
			telegramDiscussionWebUrl('t.me/hedgehog_inc/42?single'),
			'https://t.me/hedgehog_inc/42'
		);
		assert.equal(telegramDiscussionWebUrl('https://t.me/c/123/45'), null);
	});
});
