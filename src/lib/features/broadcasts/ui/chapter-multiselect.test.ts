import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';
import {
	countSelectedVolumes,
	editableVolumeChapters,
	filterPickerLibrary,
	getVolumeSelectionState,
	selectableVolumeChapters,
	toggleChapterSelection,
	toggleVolumeSelection
} from '$lib/features/broadcasts/ui/chapter-multiselect';

function chapter(
	id: string,
	title: string,
	chapterNumber: number,
	options: { published?: boolean; durationSeconds?: number } = {}
) {
	return {
		id,
		title,
		chapterNumber,
		durationSeconds: options.durationSeconds ?? 600,
		versions: [],
		...(options.published === undefined ? {} : { published: options.published })
	};
}

const library: PickerBook[] = [
	{
		id: 'book-1',
		title: 'Повелитель',
		coverUrl: null,
		volumes: [
			{
				id: 'vol-1',
				title: 'Король-нежить',
				volumeNumber: 1,
				displayLabel: 'Том 1',
				chapters: [
					chapter('ch-1', 'Пролог', 1),
					chapter('ch-2', 'Ёжик в тумане', 2),
					chapter('ch-hidden', 'Черновик', 3, { published: false })
				]
			},
			{
				id: 'vol-2',
				title: 'Кровавая валькирия',
				volumeNumber: 2,
				displayLabel: null,
				chapters: [chapter('ch-3', 'Стая хищников', 1), chapter('ch-4', 'Эпилог', 2)]
			},
			{
				id: 'vol-empty',
				title: 'Пустой том',
				volumeNumber: 3,
				displayLabel: null,
				chapters: [chapter('ch-only-hidden', 'Скрытая', 1, { published: false })]
			}
		]
	},
	{
		id: 'book-2',
		title: 'Магистр',
		coverUrl: null,
		volumes: [
			{
				id: 'vol-3',
				title: 'Начало пути',
				volumeNumber: null,
				displayLabel: 'Экстра',
				chapters: [chapter('ch-5', 'Первый шаг', 1)]
			}
		]
	}
];

function ids(groups: ReturnType<typeof filterPickerLibrary>): string[] {
	return groups.flatMap((group) =>
		group.volumes.flatMap((volumeGroup) => volumeGroup.chapters.map((c) => c.id))
	);
}

describe('selectableVolumeChapters', () => {
	it('keeps only published chapters', () => {
		const volume = library[0].volumes[0];
		assert.deepEqual(
			selectableVolumeChapters(volume).map((c) => c.id),
			['ch-1', 'ch-2']
		);
	});
});

describe('filterPickerLibrary', () => {
	it('returns the whole published tree for an empty query and skips empty volumes', () => {
		const groups = filterPickerLibrary(library, '');
		assert.deepEqual(
			groups.map((g) => ({ book: g.book.id, volumes: g.volumes.map((v) => v.volume.id) })),
			[
				{ book: 'book-1', volumes: ['vol-1', 'vol-2'] },
				{ book: 'book-2', volumes: ['vol-3'] }
			]
		);
		assert.deepEqual(ids(groups), ['ch-1', 'ch-2', 'ch-3', 'ch-4', 'ch-5']);
	});

	it('matches book titles and keeps all published chapters of its volumes', () => {
		assert.deepEqual(ids(filterPickerLibrary(library, 'повелитель')), [
			'ch-1',
			'ch-2',
			'ch-3',
			'ch-4'
		]);
	});

	it('matches volume title, label and number', () => {
		assert.deepEqual(ids(filterPickerLibrary(library, 'валькирия')), ['ch-3', 'ch-4']);
		assert.deepEqual(ids(filterPickerLibrary(library, 'Том 1')), ['ch-1', 'ch-2']);
		assert.deepEqual(ids(filterPickerLibrary(library, 'том 2')), ['ch-3', 'ch-4']);
		assert.deepEqual(ids(filterPickerLibrary(library, 'экстра')), ['ch-5']);
	});

	it('matches chapter titles case-insensitively and treats ё/е as equal', () => {
		assert.deepEqual(ids(filterPickerLibrary(library, 'ежик')), ['ch-2']);
		assert.deepEqual(ids(filterPickerLibrary(library, '  ЭПИЛОГ  ')), ['ch-4']);
		assert.deepEqual(ids(filterPickerLibrary(library, 'глава 2')), ['ch-2', 'ch-4']);
	});

	it('requires every token to match somewhere in the breadcrumb', () => {
		assert.deepEqual(ids(filterPickerLibrary(library, 'повелитель пролог')), ['ch-1']);
		assert.deepEqual(ids(filterPickerLibrary(library, 'повелитель эпилог')), ['ch-4']);
		assert.deepEqual(ids(filterPickerLibrary(library, 'магистр пролог')), []);
	});

	it('never shows unpublished chapters and reports no matches', () => {
		assert.deepEqual(ids(filterPickerLibrary(library, 'Черновик')), []);
		assert.deepEqual(ids(filterPickerLibrary(library, 'Скрытая')), []);
		assert.deepEqual(ids(filterPickerLibrary(library, 'несуществующее')), []);
	});
});

describe('getVolumeSelectionState', () => {
	const volume = library[0].volumes[0];
	it('returns none, some and all based only on published chapters', () => {
		assert.equal(getVolumeSelectionState(volume, new Set()), 'none');
		assert.equal(getVolumeSelectionState(volume, new Set(['ch-1'])), 'some');
		assert.equal(getVolumeSelectionState(volume, new Set(['ch-1', 'ch-hidden'])), 'some');
		assert.equal(getVolumeSelectionState(volume, new Set(['ch-1', 'ch-2'])), 'all');
		assert.equal(getVolumeSelectionState(volume, new Set(['ch-1', 'ch-2', 'ch-5'])), 'all');
	});
});

describe('toggleChapterSelection', () => {
	it('appends in selection order and removes on uncheck', () => {
		const first = toggleChapterSelection(['ch-3'], 'ch-1', true, 100);
		assert.deepEqual(first, { selectedIds: ['ch-3', 'ch-1'], limited: false });
		const second = toggleChapterSelection(first.selectedIds, 'ch-1', false, 100);
		assert.deepEqual(second, { selectedIds: ['ch-3'], limited: false });
		const duplicate = toggleChapterSelection(['ch-1', 'ch-3'], 'ch-1', true, 100);
		assert.deepEqual(duplicate, { selectedIds: ['ch-1', 'ch-3'], limited: false });
	});

	it('rejects selecting beyond the limit but still allows unchecking', () => {
		const rejected = toggleChapterSelection(['ch-1', 'ch-2'], 'ch-3', true, 2);
		assert.deepEqual(rejected, { selectedIds: ['ch-1', 'ch-2'], limited: true });
		const removed = toggleChapterSelection(['ch-1', 'ch-2'], 'ch-2', false, 2);
		assert.deepEqual(removed, { selectedIds: ['ch-1'], limited: false });
		const zero = toggleChapterSelection([], 'ch-1', true, 0);
		assert.deepEqual(zero, { selectedIds: [], limited: true });
	});
});

describe('toggleVolumeSelection', () => {
	const volume = library[0].volumes[0];
	it('selects all published chapters of the volume in order', () => {
		const result = toggleVolumeSelection(['ch-5'], volume, true, 100);
		assert.deepEqual(result, {
			selectedIds: ['ch-5', 'ch-1', 'ch-2'],
			limited: false
		});
	});

	it('appends only chapters that were not selected yet', () => {
		const result = toggleVolumeSelection(['ch-2', 'ch-5'], volume, true, 100);
		assert.deepEqual(result, { selectedIds: ['ch-2', 'ch-5', 'ch-1'], limited: false });
		const all = toggleVolumeSelection(['ch-1', 'ch-2'], volume, true, 100);
		assert.deepEqual(all, { selectedIds: ['ch-1', 'ch-2'], limited: false });
	});

	it('unchecks every published chapter of the volume but keeps the rest and order', () => {
		const result = toggleVolumeSelection(['ch-5', 'ch-1', 'ch-3', 'ch-2'], volume, false, 100);
		assert.deepEqual(result, { selectedIds: ['ch-5', 'ch-3'], limited: false });
		const noop = toggleVolumeSelection(['ch-5'], volume, false, 100);
		assert.deepEqual(noop, { selectedIds: ['ch-5'], limited: false });
	});

	it('rejects the whole volume toggle when it would exceed the limit', () => {
		const rejected = toggleVolumeSelection(['ch-5'], volume, true, 2);
		assert.deepEqual(rejected, { selectedIds: ['ch-5'], limited: true });
		const fits = toggleVolumeSelection(['ch-5'], volume, true, 3);
		assert.deepEqual(fits, { selectedIds: ['ch-5', 'ch-1', 'ch-2'], limited: false });
		// Unchecking is always allowed, even at the limit.
		const unchecked = toggleVolumeSelection(['ch-1', 'ch-2'], volume, false, 1);
		assert.deepEqual(unchecked, { selectedIds: [], limited: false });
	});
});

describe('countSelectedVolumes', () => {
	it('counts distinct volumes with at least one selected published chapter', () => {
		assert.equal(countSelectedVolumes(library, []), 0);
		assert.equal(countSelectedVolumes(library, ['ch-1']), 1);
		assert.equal(countSelectedVolumes(library, ['ch-1', 'ch-2']), 1);
		assert.equal(countSelectedVolumes(library, ['ch-1', 'ch-3', 'ch-5']), 3);
		assert.equal(countSelectedVolumes(library, ['ch-hidden', 'unknown']), 0);
	});
});

describe('disabled chapter locking', () => {
	const volume = library[0].volumes[0];
	const disabled = (id: string) => id === 'ch-1';

	it('excludes locked chapters from editable volume chapters', () => {
		assert.deepEqual(
			editableVolumeChapters(volume, disabled).map((c) => c.id),
			['ch-2']
		);
	});

	it('computes volume state over editable chapters only', () => {
		assert.equal(getVolumeSelectionState(volume, new Set(['ch-2']), disabled), 'all');
		assert.equal(getVolumeSelectionState(volume, new Set(['ch-1', 'ch-2']), disabled), 'all');
		assert.equal(getVolumeSelectionState(volume, new Set(['ch-1']), disabled), 'none');
	});

	it('toggles only editable chapters of the volume', () => {
		const result = toggleVolumeSelection(['ch-1'], volume, true, 100, disabled);
		assert.deepEqual(result, { selectedIds: ['ch-1', 'ch-2'], limited: false });
		const off = toggleVolumeSelection(['ch-1', 'ch-2', 'ch-5'], volume, false, 100, disabled);
		assert.deepEqual(off, { selectedIds: ['ch-1', 'ch-5'], limited: false });
	});
});
