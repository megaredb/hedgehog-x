import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	seekMarkerAtPercent,
	seekMarkerDotClass,
	seekMarkerSpanPercent,
	seekMarkerToneClass,
	type SeekMarker
} from '$lib/widgets/audio-player/ui/seek-parts/seek-markers';

describe('seek markers', () => {
	it('maps marker kinds to the shared track and tooltip tones', () => {
		assert.equal(seekMarkerToneClass('bookmark'), 'bg-warning-500');
		assert.equal(seekMarkerToneClass('illustration'), 'bg-violet-500');
		assert.equal(seekMarkerToneClass('moment'), 'bg-success-500');
		assert.equal(seekMarkerToneClass(undefined), 'bg-warning-500');
		assert.equal(seekMarkerDotClass('bookmark'), 'bg-warning-400');
		assert.equal(seekMarkerDotClass('illustration'), 'bg-violet-400');
		assert.equal(seekMarkerDotClass('moment'), 'bg-success-400');
	});

	it('hit-tests point and range markers with a 1% slop', () => {
		const markers: SeekMarker[] = [
			{ id: 'bookmark', percent: 20, note: 'Закладка' },
			{ id: 'range', percent: 40, endPercent: 50, kind: 'illustration' },
			{ id: 'moment', percent: 80, kind: 'moment' }
		];
		assert.equal(seekMarkerAtPercent(markers, 19)?.id, 'bookmark');
		assert.equal(seekMarkerAtPercent(markers, 21)?.id, 'bookmark');
		assert.equal(seekMarkerAtPercent(markers, 21.5), null);
		assert.equal(seekMarkerAtPercent(markers, 39)?.id, 'range');
		assert.equal(seekMarkerAtPercent(markers, 50.5)?.id, 'range');
		assert.equal(seekMarkerAtPercent(markers, 51)?.id, 'range');
		assert.equal(seekMarkerAtPercent(markers, 79)?.id, 'moment');
		assert.equal(seekMarkerAtPercent(markers, 79.5)?.id, 'moment');
		assert.equal(seekMarkerAtPercent(markers, 81.5), null);
		assert.equal(seekMarkerAtPercent([], 50), null);
	});

	it('clamps range spans to the visible track', () => {
		assert.equal(seekMarkerSpanPercent(25, 50), 25);
		assert.equal(seekMarkerSpanPercent(90, 130), 40);
		assert.equal(seekMarkerSpanPercent(10, 200), 100);
		assert.equal(seekMarkerSpanPercent(50, 20), 0);
		assert.equal(seekMarkerSpanPercent(Number.NaN, 20), 0);
	});
});
