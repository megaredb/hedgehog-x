import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ChatPinnedMessage } from '$lib/entities/chat';
import {
	PINNED_BANNER_UNPIN_ARIA,
	PINNED_BANNER_UNPIN_TITLE,
	chatPinnedBannerView,
	pinnedAuthorName
} from '$lib/features/chat/ui/chat-banner-parts/chatPinnedBanner';

const MESSAGE: ChatPinnedMessage = {
	id: 'msg-1',
	userId: 'user-1',
	name: 'Север',
	body: 'Закреплённое сообщение',
	createdAt: '2026-01-15T12:00:00.000Z'
};

describe('chat/chatPinnedBanner helpers', () => {
	it('falls back to the raw author name without a formatter', () => {
		assert.equal(pinnedAuthorName('Север'), 'Север');
	});

	it('delegates the author label to the caller formatter', () => {
		assert.equal(
			pinnedAuthorName('Север', (name) => `Закрепил: ${name}`),
			'Закрепил: Север'
		);
	});

	it('hides the banner without a pinned message', () => {
		assert.deepEqual(
			chatPinnedBannerView(null, true, () => {}),
			{
				visible: false,
				canUnpin: false
			}
		);
		assert.deepEqual(chatPinnedBannerView(undefined, true), { visible: false, canUnpin: false });
	});

	it('shows unpin only for a moderator with an unpin handler', () => {
		assert.deepEqual(
			chatPinnedBannerView(MESSAGE, true, () => {}),
			{
				visible: true,
				canUnpin: true
			}
		);
		assert.equal(chatPinnedBannerView(MESSAGE, false, () => {}).canUnpin, false);
		assert.equal(chatPinnedBannerView(MESSAGE, true).canUnpin, false);
	});

	it('keeps the default Russian unpin labels', () => {
		assert.equal(PINNED_BANNER_UNPIN_TITLE, 'Открепить');
		assert.equal(PINNED_BANNER_UNPIN_ARIA, 'Открепить закреплённое сообщение');
	});
});
