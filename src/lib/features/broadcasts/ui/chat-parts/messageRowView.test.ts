import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
	BroadcastChatRowMessage,
	BroadcastIllustration,
	ChatMessageTimingSegment
} from '$lib/entities/broadcast';
import { strings } from '$lib/shared/constants';
import {
	chatSentTimeLabel,
	emojiOnlySizeClass,
	illustrationCaption,
	resolveMessageTimingView
} from './messageRowView';

const START = new Date('2026-12-24T18:00:00.000Z');

function at(seconds: number): Date {
	return new Date(START.getTime() + seconds * 1000);
}

function message(overrides: Partial<BroadcastChatRowMessage> = {}): BroadcastChatRowMessage {
	return {
		id: 'm-1',
		userId: 'u-1',
		name: 'Аня',
		avatar: null,
		body: 'Привет',
		createdAt: at(90),
		offsetSeconds: 40,
		...overrides
	};
}

const ILLUSTRATION: BroadcastIllustration = {
	id: 'illus-1',
	key: 'item-1:default:illus-1:0',
	itemId: 'item-1',
	itemIndex: 0,
	itemTitle: 'Глава 7. Тихий океан',
	volumeTitle: 'Том II. Северный ветер',
	chapterId: 'ch-7',
	versionId: 'default',
	imageUrl: '/img/illustration.webp',
	caption: 'Рассвет над океаном',
	showAtSeconds: 12,
	programStartSeconds: 0,
	programTimeSeconds: 75,
	sortOrder: 0
};

describe('emojiOnlySizeClass', () => {
	it('uses the single-size ladder for grapheme counts', () => {
		assert.equal(emojiOnlySizeClass(0), 'text-7xl');
		assert.equal(emojiOnlySizeClass(1), 'text-7xl');
		assert.equal(emojiOnlySizeClass(2), 'text-6xl');
		assert.equal(emojiOnlySizeClass(3), 'text-6xl');
		assert.equal(emojiOnlySizeClass(4), 'text-5xl');
		assert.equal(emojiOnlySizeClass(6), 'text-5xl');
		assert.equal(emojiOnlySizeClass(7), 'text-4xl');
		assert.equal(emojiOnlySizeClass(9), 'text-4xl');
		assert.equal(emojiOnlySizeClass(10), 'text-3xl');
		assert.equal(emojiOnlySizeClass(14), 'text-3xl');
		assert.equal(emojiOnlySizeClass(15), 'text-2xl');
		assert.equal(emojiOnlySizeClass(20), 'text-2xl');
		assert.equal(emojiOnlySizeClass(21), 'text-xl');
		assert.equal(emojiOnlySizeClass(99), 'text-xl');
	});
});

describe('illustrationCaption', () => {
	it('joins caption, origin and both timings', () => {
		const caption = illustrationCaption(ILLUSTRATION);
		assert.ok(caption.startsWith('Рассвет над океаном'));
		assert.ok(caption.includes('Том «Том II. Северный ветер» · Глава 7. Тихий океан'));
		assert.ok(caption.includes('1:15 в эфире · 0:12 в главе'));
	});

	it('skips a missing caption and volume', () => {
		const caption = illustrationCaption({
			...ILLUSTRATION,
			caption: null,
			volumeTitle: undefined
		});
		assert.equal(caption, 'Глава 7. Тихий океан · 1:15 в эфире · 0:12 в главе');
	});
});

describe('chatSentTimeLabel', () => {
	it('returns an empty label for an invalid date', () => {
		assert.equal(chatSentTimeLabel('not-a-date'), '');
	});

	it('formats a valid timestamp as HH:MM', () => {
		assert.match(chatSentTimeLabel(at(90)), /^\d{2}:\d{2}$/);
	});
});

describe('resolveMessageTimingView', () => {
	it('uses wall-clock program time and the message offset for live rows', () => {
		const view = resolveMessageTimingView(message(), 'live', START, null);
		assert.equal(view.programTimeLabel, '1:30');
		assert.equal(view.chapterTimeLabel, '0:40');
		assert.equal(view.recordedTimeTitle, undefined);
		assert.match(view.sentTimeLabel, /^\d{2}:\d{2}$/);
		assert.ok(view.sentTimeFullLabel.length > 0);
	});

	it('resolves the recorded audio position from replay segments', () => {
		const segments: ChatMessageTimingSegment[] = [
			{
				programStartSeconds: 0,
				programEndSeconds: 3600,
				audioStartSeconds: 0,
				audioEndSeconds: 3600,
				playbackRate: 1,
				item: { title: 'Глава 7. Тихий океан' }
			}
		];
		const view = resolveMessageTimingView(message(), 'published', START, segments);
		assert.equal(view.programTimeLabel, '1:30');
		assert.equal(view.chapterTimeLabel, '1:30');
		assert.equal(
			view.recordedTimeTitle,
			strings.broadcasts.chatMessageAudioPosition('Глава 7. Тихий океан', '1:30')
		);
	});

	it('keeps program time and leaves the audio position empty outside segments', () => {
		const view = resolveMessageTimingView(message(), 'published', START, []);
		assert.equal(view.programTimeLabel, '1:30');
		assert.equal(view.chapterTimeLabel, null);
		assert.equal(view.recordedTimeTitle, strings.broadcasts.chatMessageProgramTimeTitle('1:30'));
	});

	it('falls back to the legacy offset when timestamps are unusable', () => {
		const view = resolveMessageTimingView(
			message({ createdAt: 'not-a-date', offsetSeconds: 75 }),
			'live',
			null,
			null
		);
		assert.equal(view.programTimeLabel, '1:15');
		assert.equal(view.chapterTimeLabel, '1:15');
		assert.equal(view.sentTimeLabel, '');
	});
});
