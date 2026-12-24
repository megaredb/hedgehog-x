import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OfflineVolume } from '$lib/features/offline-db';
import { formatDecimalHours } from '$lib/shared/lib/utils';
import {
	bookVolumesSortLabel,
	computeVolumePopupPlacement,
	isBookVolumesSort,
	isBookVolumesView,
	isVolumePopupPointer,
	resolveBookVolumes,
	sortBookVolumes,
	volumeDurationLabel,
	volumeStatusLabel
} from './book-page';

function makeVolume(id: string, overrides: Partial<OfflineVolume> = {}): OfflineVolume {
	return {
		id,
		bookId: 'book-1',
		volumeNumber: 1,
		title: 'Том ' + id,
		coverUrl: '',
		likesCount: 0,
		...overrides
	};
}

describe('volume view and sort guards', () => {
	it('accepts only known stored view values', () => {
		assert.equal(isBookVolumesView('grid'), true);
		assert.equal(isBookVolumesView('list'), true);
		assert.equal(isBookVolumesView('table'), false);
		assert.equal(isBookVolumesView(null), false);
	});

	it('accepts only known stored sort values', () => {
		assert.equal(isBookVolumesSort('order'), true);
		assert.equal(isBookVolumesSort('new'), true);
		assert.equal(isBookVolumesSort('title'), true);
		assert.equal(isBookVolumesSort('pop'), false);
		assert.equal(isBookVolumesSort(undefined), false);
	});

	it('maps sort modes to the existing labels', () => {
		assert.equal(bookVolumesSortLabel('order'), 'По порядку');
		assert.equal(bookVolumesSortLabel('new'), 'Сначала новые');
		assert.equal(bookVolumesSortLabel('title'), 'По названию');
	});
});

describe('resolveBookVolumes', () => {
	it('prefers the SSR list and filters unpublished volumes', () => {
		const server = [
			makeVolume('draft', { sortOrder: 1, published: false }),
			makeVolume('server', { sortOrder: 2, published: true })
		];
		const local = [makeVolume('local')];
		assert.deepEqual(
			resolveBookVolumes(server, local, false).map((volume) => volume.id),
			['server']
		);
		assert.deepEqual(
			resolveBookVolumes(server, local, true).map((volume) => volume.id),
			['draft', 'server']
		);
	});

	it('falls back to sorted local volumes when SSR data is absent', () => {
		const local = [
			makeVolume('third', { sortOrder: 3, volumeNumber: 3 }),
			makeVolume('second', { sortOrder: 2, volumeNumber: 2 }),
			makeVolume('draft', { sortOrder: 1, published: false }),
			makeVolume('first', { sortOrder: 1, volumeNumber: 1 })
		];
		const result = resolveBookVolumes([], local, false);
		assert.deepEqual(
			result.map((volume) => volume.id),
			['first', 'second', 'third']
		);
	});

	it('uses volume number as the tie-breaker', () => {
		const local = [
			makeVolume('b', { sortOrder: 1, volumeNumber: 2 }),
			makeVolume('a', { volumeNumber: 1 })
		];
		assert.deepEqual(
			resolveBookVolumes(undefined, local, false).map((v) => v.id),
			['a', 'b']
		);
	});
});

describe('sortBookVolumes', () => {
	const volumes = [
		makeVolume('middle', { title: 'Бета', sortOrder: 2, volumeNumber: 2 }),
		makeVolume('newest', { title: 'Гамма', sortOrder: 3, volumeNumber: 1 }),
		makeVolume('oldest', { title: 'Альфа', sortOrder: 1, volumeNumber: 3 })
	];

	it('sorts by series order without mutating the source', () => {
		const result = sortBookVolumes(volumes, 'order');
		assert.deepEqual(
			result.map((volume) => volume.id),
			['oldest', 'middle', 'newest']
		);
		assert.deepEqual(
			volumes.map((volume) => volume.id),
			['middle', 'newest', 'oldest']
		);
	});

	it('sorts newest first by sort order', () => {
		assert.deepEqual(
			sortBookVolumes(volumes, 'new').map((volume) => volume.id),
			['newest', 'middle', 'oldest']
		);
	});

	it('sorts by Russian title', () => {
		assert.deepEqual(
			sortBookVolumes(volumes, 'title').map((volume) => volume.id),
			['oldest', 'middle', 'newest']
		);
	});
});

describe('volumeDurationLabel', () => {
	it('returns null for missing or non-positive durations', () => {
		assert.equal(volumeDurationLabel(0), null);
		assert.equal(volumeDurationLabel(-10), null);
		assert.equal(volumeDurationLabel(Number.NaN), null);
	});

	it('formats minutes under an hour and decimal hours above', () => {
		assert.equal(volumeDurationLabel(30), '1 мин');
		assert.equal(volumeDurationLabel(90), '2 мин');
		assert.equal(volumeDurationLabel(3599), '60 мин');
		assert.equal(volumeDurationLabel(5400), formatDecimalHours(5400) + ' ч');
	});
});

describe('volumeStatusLabel', () => {
	it('maps the known volume statuses', () => {
		assert.equal(volumeStatusLabel('ongoing'), 'Выходит');
		assert.equal(volumeStatusLabel('completed'), 'Завершён');
		assert.equal(volumeStatusLabel('hatus'), 'На паузе');
		assert.equal(volumeStatusLabel('dropped'), 'Заброшен');
	});

	it('returns null for an empty or unknown status', () => {
		assert.equal(volumeStatusLabel(null), null);
		assert.equal(volumeStatusLabel(''), null);
		assert.equal(volumeStatusLabel('unknown'), null);
	});
});

describe('computeVolumePopupPlacement', () => {
	it('opens to the right of the card when there is room', () => {
		assert.deepEqual(computeVolumePopupPlacement({ left: 100, right: 200, top: 100 }, 1200, 800), {
			left: 212,
			top: 100,
			width: 360
		});
	});

	it('flips to the left when the right side overflows', () => {
		assert.deepEqual(computeVolumePopupPlacement({ left: 900, right: 1000, top: 100 }, 1200, 800), {
			left: 528,
			top: 100,
			width: 360
		});
	});

	it('clamps to the viewport and shrinks on narrow screens', () => {
		assert.deepEqual(computeVolumePopupPlacement({ left: 300, right: 400, top: 700 }, 300, 800), {
			left: 8,
			top: 432,
			width: 284
		});
		assert.equal(computeVolumePopupPlacement({ left: 0, right: 50, top: 0 }, 200, 800).width, 240);
		assert.equal(computeVolumePopupPlacement({ left: 0, right: 50, top: 0 }, 200, 800).top, 8);
	});
});

describe('isVolumePopupPointer', () => {
	it('shows the tooltip only for mouse pointers', () => {
		assert.equal(isVolumePopupPointer('mouse'), true);
		assert.equal(isVolumePopupPointer('touch'), false);
		assert.equal(isVolumePopupPointer('pen'), false);
	});
});
