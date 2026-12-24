import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import {
	TELEGRAM_WIDGET_SRC,
	TELEGRAM_WIDGET_TIMEOUT_MS,
	commentsEdgeMargin,
	commentsEdgePadding,
	resolveTelegramCommentsPhase,
	telegramWidgetAttributes
} from './telegramComments';

describe('resolveTelegramCommentsPhase', () => {
	it('shows offline when the browser is offline or force-offline is on', () => {
		assert.equal(
			resolveTelegramCommentsPhase({ isOnline: false, forceOffline: false, hasDiscussion: true }),
			'offline'
		);
		assert.equal(
			resolveTelegramCommentsPhase({ isOnline: true, forceOffline: true, hasDiscussion: true }),
			'offline'
		);
	});

	it('prefers offline over an unlinked discussion', () => {
		assert.equal(
			resolveTelegramCommentsPhase({ isOnline: false, forceOffline: false, hasDiscussion: false }),
			'offline'
		);
	});

	it('shows the unlinked notice when online without a discussion link', () => {
		assert.equal(
			resolveTelegramCommentsPhase({ isOnline: true, forceOffline: false, hasDiscussion: false }),
			'unlinked'
		);
	});

	it('shows the widget when online with a parsed discussion', () => {
		assert.equal(
			resolveTelegramCommentsPhase({ isOnline: true, forceOffline: false, hasDiscussion: true }),
			'widget'
		);
	});
});

describe('comments edge-to-edge classes', () => {
	it('adds the horizontal offset only for edge-to-edge notices', () => {
		assert.equal(commentsEdgeMargin(true), 'mx-4 sm:mx-0');
		assert.equal(commentsEdgeMargin(false), '');
	});

	it('adds padding only for the edge-to-edge direct link', () => {
		assert.equal(commentsEdgePadding(true), 'px-4 sm:px-0');
		assert.equal(commentsEdgePadding(false), '');
	});
});

describe('telegramWidgetAttributes', () => {
	it('sets the light theme attributes without a dark marker', () => {
		const attrs = telegramWidgetAttributes('https://t.me/channel/123', false);
		assert.equal(attrs['data-telegram-discussion'], 'https://t.me/channel/123');
		assert.equal(attrs['data-comments-limit'], '10');
		assert.equal(attrs['data-color'], 'e06437');
		assert.equal(attrs['data-dark-color'], 'f07b4f');
		assert.equal(attrs['data-colorful'], '1');
		assert.equal(attrs['data-dark'], undefined);
	});

	it('adds the dark marker in the dark theme', () => {
		const attrs = telegramWidgetAttributes('chat', true);
		assert.equal(attrs['data-dark'], '1');
		assert.equal(attrs['data-telegram-discussion'], 'chat');
	});

	it('keeps the widget script source and its timeout', () => {
		assert.equal(TELEGRAM_WIDGET_SRC, 'https://telegram.org/js/telegram-widget.js?22');
		assert.equal(TELEGRAM_WIDGET_TIMEOUT_MS, 8000);
	});

	it('has the matching strings for the notice states', () => {
		assert.ok(strings.comments.offlineTitle.length > 0);
		assert.ok(strings.comments.unlinkedTitle.length > 0);
		assert.ok(strings.comments.blockedTitle.length > 0);
	});
});
