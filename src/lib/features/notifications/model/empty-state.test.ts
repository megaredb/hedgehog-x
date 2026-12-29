import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { notificationEmptyCopy } from './empty-state';

describe('notifications empty-state copy', () => {
	it('returns distinct unread copy for every category', () => {
		const titles = new Set([
			notificationEmptyCopy('updates', false).title,
			notificationEmptyCopy('broadcasts', false).title,
			notificationEmptyCopy('proposals', false).title,
			notificationEmptyCopy('important', false).title
		]);
		assert.equal(titles.size, 4);
	});

	it('splits important notifications by payment/system', () => {
		assert.notEqual(
			notificationEmptyCopy('important', false, 'payment').description,
			notificationEmptyCopy('important', false, 'system').description
		);
	});

	it('uses read-filter copy with category-specific description', () => {
		const read = notificationEmptyCopy('broadcasts', true);
		assert.equal(read.title, 'Прочитанных уведомлений нет');
		assert.notEqual(read.description, notificationEmptyCopy('proposals', true).description);
		assert.notEqual(read.title, notificationEmptyCopy('broadcasts', false).title);
	});
});
