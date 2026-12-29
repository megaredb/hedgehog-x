import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildBroadcastProgressMarkers,
	findBroadcastProgressMarkersNear,
	isBroadcastProgressMarkerRevealed,
	type BroadcastProgressBookmarkInput
} from '$lib/entities/broadcast/progress-markers';
import type { BroadcastPlaylistItem } from '$lib/entities/broadcast/domain';
import type { BroadcastProgramMoment } from '$lib/entities/broadcast/moments';
import type { BroadcastProgramBar } from '$lib/entities/broadcast/program-bar';

function item(id: string, chapterId = 'chapter-' + id): BroadcastPlaylistItem {
	return {
		id,
		broadcastId: 'b1',
		position: 0,
		chapterId,
		versionId: 'default',
		title: 'Глава 1. Старт',
		chapterNumber: 1,
		volumeId: 'v1',
		volumeTitle: 'Том',
		bookId: 'bk1',
		bookTitle: 'Книга',
		audioUrl: '/a.mp3',
		durationSeconds: 100,
		createdAt: new Date()
	};
}

function moment(overrides: Partial<BroadcastProgramMoment> = {}): BroadcastProgramMoment {
	return {
		id: 'm1',
		key: 'i1:default:m1:0',
		itemId: 'i1',
		itemIndex: 0,
		itemTitle: 'Глава 1. Старт',
		volumeTitle: 'Том 1',
		chapterId: 'chapter-i1',
		versionId: 'default',
		title: 'Начало',
		showAtSeconds: 12,
		programStartSeconds: 0,
		programTimeSeconds: 12,
		illustrationId: 'ill-1',
		imageUrl: '/ill.webp',
		blurhash: null,
		caption: 'Подпись картинки',
		sortOrder: 0,
		...overrides
	};
}

const bar: BroadcastProgramBar = {
	version: 1,
	mode: 'replay',
	broadcastId: 'b1',
	programDurationSeconds: 200,
	canSeek: true,
	items: [],
	segments: [
		{
			id: 's1',
			itemId: 'i1',
			itemIndex: 0,
			title: 'Глава 1. Старт',
			programStartSeconds: 0,
			programEndSeconds: 30,
			audioStartSeconds: 0,
			audioEndSeconds: 30,
			playbackRate: 1
		},
		{
			id: 's2',
			itemId: 'i2',
			itemIndex: 1,
			title: 'Глава 2. Финиш',
			programStartSeconds: 100,
			programEndSeconds: 130,
			audioStartSeconds: 10,
			audioEndSeconds: 40,
			playbackRate: 2
		}
	]
};

describe('broadcast progress markers', () => {
	it('maps local moments and bookmarks to program time and carries chapter + caption', () => {
		const bookmarks: BroadcastProgressBookmarkInput[] = [
			{
				id: 'b1',
				broadcastItemId: 'i1',
				chapterId: 'chapter-i1',
				versionId: 'default',
				timestampSeconds: 15,
				endTimestampSeconds: 20,
				note: 'Метка'
			},
			{
				id: 'b2',
				broadcastItemId: 'i2',
				chapterId: 'chapter-i2',
				versionId: 'default',
				timestampSeconds: 12
			}
		];
		const markers = buildBroadcastProgressMarkers({
			bar,
			items: [item('i1'), item('i2', 'chapter-i2')],
			moments: [moment()],
			bookmarks
		});
		const image = markers.find((entry) => entry.kind === 'illustration');
		assert.equal(image?.programTimeSeconds, 12);
		assert.equal(image?.label, 'Начало');
		assert.equal(image?.caption, 'Подпись картинки');
		assert.equal(image?.itemTitle, 'Глава 1. Старт');
		assert.equal(image?.volumeTitle, 'Том');
		assert.equal(image?.chapterBadge, 'Глава 1');
		const firstBookmark = markers.find((entry) => entry.sourceId === 'b1');
		assert.equal(firstBookmark?.programTimeSeconds, 15);
		assert.equal(firstBookmark?.endProgramTimeSeconds, 20);
		assert.equal(firstBookmark?.label, 'Метка');
		const second = markers.find((entry) => entry.sourceId === 'b2');
		assert.equal(second?.programTimeSeconds, 101); // (12 - audioStart 10) / rate 2 + programStart 100
		assert.equal(second?.itemTitle, 'Глава 2. Финиш');
	});

	it('ignores removed items, maps legacy bookmarks by chapter/version, and emits kind moment without image', () => {
		const bookmarks: BroadcastProgressBookmarkInput[] = [
			{ id: 'legacy', chapterId: 'chapter-i1', versionId: 'default', timestampSeconds: 5 },
			{
				id: 'removed',
				broadcastItemId: 'gone',
				chapterId: 'chapter-i1',
				versionId: 'default',
				timestampSeconds: 5
			}
		];
		const markers = buildBroadcastProgressMarkers({
			bar,
			items: [item('i1')],
			moments: [moment({ illustrationId: null, imageUrl: null, caption: null })],
			bookmarks
		});
		assert.equal(markers.filter((entry) => entry.kind === 'moment').length, 1);
		assert.equal(
			markers.some((entry) => entry.sourceId === 'removed'),
			false
		);
		assert.equal(markers.find((entry) => entry.sourceId === 'legacy')?.programTimeSeconds, 5);
	});

	it('emits all occurrences when an item runs in several segments', () => {
		const repeated: BroadcastProgramBar = {
			...bar,
			segments: [
				...(bar.segments ?? []),
				{
					id: 's3',
					itemId: 'i1',
					itemIndex: 0,
					title: 'Глава 1. Старт',
					programStartSeconds: 150,
					programEndSeconds: 180,
					audioStartSeconds: 0,
					audioEndSeconds: 30,
					playbackRate: 1
				}
			]
		};
		const markers = buildBroadcastProgressMarkers({
			bar: repeated,
			items: [item('i1')],
			moments: [moment()],
			bookmarks: []
		});
		assert.deepEqual(
			markers.map((entry) => entry.programTimeSeconds),
			[12, 162]
		);
	});

	it('finds nearest/range markers and reveals spoilers after the timestamp', () => {
		const markers = buildBroadcastProgressMarkers({
			bar,
			items: [item('i1')],
			moments: [moment()],
			bookmarks: [
				{
					id: 'b1',
					broadcastItemId: 'i1',
					chapterId: 'chapter-i1',
					timestampSeconds: 15,
					endTimestampSeconds: 20
				}
			]
		});
		assert.deepEqual(
			findBroadcastProgressMarkersNear(markers, 17, 0.2).map((entry) => entry.sourceId),
			['b1']
		);
		assert.equal(findBroadcastProgressMarkersNear(markers, 12.4, 0.5).length, 1);
		const future = markers.find((entry) => entry.kind === 'illustration')!;
		assert.equal(isBroadcastProgressMarkerRevealed(future, 11, true), false);
		assert.equal(isBroadcastProgressMarkerRevealed(future, 11.9, true), false);
		assert.equal(isBroadcastProgressMarkerRevealed(future, 12, true), true);
		assert.equal(isBroadcastProgressMarkerRevealed(future, 12.1, true), true);
		assert.equal(isBroadcastProgressMarkerRevealed(future, 1, false), true);
		assert.equal(
			isBroadcastProgressMarkerRevealed(
				markers.find((entry) => entry.kind === 'bookmark')!,
				1,
				true
			),
			true
		);
	});
});
