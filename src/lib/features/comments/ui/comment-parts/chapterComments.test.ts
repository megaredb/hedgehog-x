import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import {
	CHAPTER_COMMENTS_STICK_THRESHOLD,
	chapterCommentsDiscussionUrl,
	chapterCommentsTitle,
	isCommentsNearBottom
} from './chapterComments';

describe('isCommentsNearBottom', () => {
	const metrics = (scrollHeight: number, scrollTop: number, clientHeight: number) => ({
		scrollHeight,
		scrollTop,
		clientHeight
	});

	it('treats the threshold boundary as still near the bottom', () => {
		assert.equal(isCommentsNearBottom(metrics(1000, 340, 600)), true);
		assert.equal(isCommentsNearBottom(metrics(1000, 339, 600)), false);
	});

	it('uses 60px by default and accepts a custom threshold', () => {
		assert.equal(CHAPTER_COMMENTS_STICK_THRESHOLD, 60);
		assert.equal(isCommentsNearBottom(metrics(500, 0, 440), 60), true);
		assert.equal(isCommentsNearBottom(metrics(500, 0, 440), 59), false);
	});

	it('is true at the very bottom', () => {
		assert.equal(isCommentsNearBottom(metrics(800, 200, 600)), true);
	});
});

describe('chapterCommentsTitle', () => {
	it('formats a chapter title with its number', () => {
		assert.equal(
			chapterCommentsTitle({ chapterNumber: 7, title: 'Ночь' }),
			strings.share.chapterOption(7, 'Ночь')
		);
	});

	it('falls back to the shared title without a chapter', () => {
		assert.equal(chapterCommentsTitle(null), strings.comments.chapterCommentsFallback);
		assert.equal(chapterCommentsTitle(undefined), strings.comments.chapterCommentsFallback);
	});
});

describe('chapterCommentsDiscussionUrl', () => {
	const chapter = { telegramPostUrl: 'https://t.me/channel/10' };

	it('falls back to the chapter link when the override is omitted', () => {
		assert.equal(chapterCommentsDiscussionUrl(chapter), chapter.telegramPostUrl);
	});

	it('returns the explicit version-specific post when provided', () => {
		assert.equal(
			chapterCommentsDiscussionUrl(chapter, 'https://t.me/channel/99'),
			'https://t.me/channel/99'
		);
	});

	it('honours an explicit null override instead of falling back', () => {
		assert.equal(chapterCommentsDiscussionUrl(chapter, null), null);
	});

	it('returns null when no chapter or link exists', () => {
		assert.equal(chapterCommentsDiscussionUrl(null), null);
		assert.equal(chapterCommentsDiscussionUrl({ telegramPostUrl: null }), null);
		assert.equal(chapterCommentsDiscussionUrl({}), null);
	});
});
