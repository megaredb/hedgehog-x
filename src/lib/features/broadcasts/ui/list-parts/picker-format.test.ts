import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import {
	formatPickerChapterAccCount,
	formatPickerChapterCount,
	formatPickerChapterTitle,
	formatPickerDuration,
	formatPickerVolumeCount
} from '$lib/features/broadcasts/ui/list-parts/picker-format';

describe('picker format helpers', () => {
	it('formats chapter durations as minutes or seconds', () => {
		assert.equal(formatPickerDuration(125), strings.broadcasts.durationMinShort(2));
		assert.equal(formatPickerDuration(45), strings.broadcasts.durationSecShort(45));
		assert.equal(formatPickerDuration(-10), strings.broadcasts.durationSecShort(0));
	});

	it('pluralizes chapter and volume counts', () => {
		assert.ok(formatPickerChapterCount(1).startsWith('1 '));
		assert.ok(formatPickerChapterAccCount(2).startsWith('2 '));
		assert.ok(formatPickerVolumeCount(5).startsWith('5 '));
	});

	it('marks a hidden chapter only when asked', () => {
		const hidden = { chapterNumber: 3, title: 'Черновик', published: false };
		assert.equal(formatPickerChapterTitle(hidden), '3. Черновик');
		assert.equal(
			formatPickerChapterTitle(hidden, { hiddenSuffix: true }),
			`3. Черновик${strings.broadcasts.chapterHiddenSuffix}`
		);
		assert.equal(
			formatPickerChapterTitle({ ...hidden, published: true }, { hiddenSuffix: true }),
			'3. Черновик'
		);
	});
});
