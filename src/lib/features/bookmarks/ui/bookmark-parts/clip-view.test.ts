import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pageTitle, strings } from '$lib/shared/constants';
import { resolveMediaUrl } from '$lib/shared/lib/utils';
import {
	clampClipTime,
	clipCoverUrl,
	clipCurrentTime,
	clipDurationSeconds,
	clipOgDescription,
	clipOgImage,
	clipOgTitle,
	clipPercentFromClientX,
	clipPreviewSeconds,
	clipRangeCompact,
	clipRangeLabel,
	clipResumeTime,
	clipSeekSeconds,
	isCurrentClipTrack
} from './clip-view';

const WINDOW = { startSeconds: 30, endSeconds: 90 };

describe('clip view helpers', () => {
	it('measures the clip window with a one second floor', () => {
		assert.equal(clipDurationSeconds(WINDOW), 60);
		assert.equal(clipDurationSeconds({ startSeconds: 30, endSeconds: 30 }), 1);
		assert.equal(clipRangeLabel(WINDOW), '0:30 – 1:30');
		assert.equal(clipRangeCompact(WINDOW), '0:30–1:30');
	});

	it('builds the og title and description with and without a note', () => {
		assert.equal(
			clipOgTitle('Глава 1', 'Книга'),
			pageTitle(`Глава 1 · Книга — ${strings.clipPage.ogTitleSuffix}`)
		);
		assert.equal(
			clipOgDescription({
				note: 'цитата',
				window: WINDOW,
				bookTitle: 'Книга',
				volumeLabel: 'Том 1'
			}),
			strings.clipPage.ogNoteDescription('цитата', '0:30–1:30', 'Том 1')
		);
		assert.equal(
			clipOgDescription({ note: null, window: WINDOW, bookTitle: 'Книга', volumeLabel: 'Том 1' }),
			strings.clipPage.ogDefaultDescription('0:30–1:30', 'Книга', 'Том 1')
		);
	});

	it('resolves the og image against the request origin and falls back to the logo', () => {
		assert.equal(
			clipOgImage('/cover.jpg', 'https://hedgehog.test'),
			new URL(resolveMediaUrl('/cover.jpg'), 'https://hedgehog.test').href
		);
		assert.equal(
			clipOgImage('http://[invalid', 'https://hedgehog.test'),
			'https://hedgehog.test/logo.webp'
		);
		assert.equal(clipCoverUrl({ coverUrl: '/v.jpg' }, { coverUrl: '/b.jpg' }), '/v.jpg');
		assert.equal(clipCoverUrl({ coverUrl: '' }, { coverUrl: '/b.jpg' }), '/b.jpg');
		assert.equal(clipCoverUrl({}, {}), '/logo.webp');
	});

	it('detects the current clip preview track', () => {
		const track = {
			id: 'ch-1',
			versionId: 'alt',
			clipPreview: true,
			clipStart: 30,
			clipEnd: 90
		};
		const clip = { ...WINDOW, versionId: 'alt' };
		assert.equal(isCurrentClipTrack(track, clip, 'ch-1'), true);
		assert.equal(isCurrentClipTrack({ ...track, clipPreview: false }, clip, 'ch-1'), false);
		assert.equal(isCurrentClipTrack({ ...track, id: 'ch-2' }, clip, 'ch-1'), false);
		assert.equal(isCurrentClipTrack({ ...track, versionId: 'default' }, clip, 'ch-1'), false);
		assert.equal(isCurrentClipTrack({ ...track, clipEnd: 91 }, clip, 'ch-1'), false);
		assert.equal(
			isCurrentClipTrack(
				{ ...track, versionId: undefined },
				{ ...clip, versionId: undefined },
				'ch-1'
			),
			true
		);
		assert.equal(isCurrentClipTrack(null, clip, 'ch-1'), false);
	});

	it('clamps the player time to the clip and honours a pending seek', () => {
		assert.equal(
			clipCurrentTime(WINDOW, { isCurrent: true, playerTime: 50, pendingTime: null }),
			50
		);
		assert.equal(
			clipCurrentTime(WINDOW, { isCurrent: true, playerTime: 5, pendingTime: null }),
			30
		);
		assert.equal(
			clipCurrentTime(WINDOW, { isCurrent: true, playerTime: 999, pendingTime: null }),
			90
		);
		assert.equal(
			clipCurrentTime(WINDOW, { isCurrent: false, playerTime: 50, pendingTime: null }),
			30
		);
		assert.equal(
			clipCurrentTime(WINDOW, { isCurrent: false, playerTime: 50, pendingTime: 70 }),
			70
		);
	});

	it('clamps clip times before the start and near the end', () => {
		assert.equal(clampClipTime(WINDOW, 10), 30);
		assert.equal(clampClipTime(WINDOW, 60), 60);
		assert.equal(clampClipTime(WINDOW, 89.9), 89.75);
		assert.equal(clampClipTime(WINDOW, 200), 89.75);
		assert.equal(clampClipTime({ startSeconds: 30, endSeconds: 30 }, 30), 30);
	});

	it('resumes inside the clip and restarts outside or at its end', () => {
		assert.equal(clipResumeTime(WINDOW, 50), 50);
		assert.equal(clipResumeTime(WINDOW, 29), 30);
		assert.equal(clipResumeTime(WINDOW, 89.5), 30);
		assert.equal(clipResumeTime(WINDOW, 200), 30);
	});

	it('converts waveform ratios and percentages into seconds', () => {
		assert.equal(clipSeekSeconds(WINDOW, 0.5), 60);
		assert.equal(clipSeekSeconds(WINDOW, 0), 30);
		assert.equal(clipSeekSeconds(WINDOW, 1), 90);
		assert.equal(clipSeekSeconds(WINDOW, -1), 30);
		assert.equal(clipSeekSeconds(WINDOW, 2), 90);
		assert.equal(clipPreviewSeconds(WINDOW, 50), 60);
		assert.equal(clipPreviewSeconds(WINDOW, 100), 90);
	});

	it('maps pointer coordinates to clamped percentages', () => {
		assert.equal(clipPercentFromClientX(250, 100, 300), 50);
		assert.equal(clipPercentFromClientX(0, 100, 300), 0);
		assert.equal(clipPercentFromClientX(999, 100, 300), 100);
		assert.equal(clipPercentFromClientX(250, 100, 0), 0);
	});
});
