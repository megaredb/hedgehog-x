import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
	BroadcastProgramBar,
	BroadcastProgramBarRun,
	BroadcastProgressMarker
} from '$lib/entities/broadcast';
import {
	PROGRAM_SEEK_PENDING_TIMEOUT_MS,
	PROGRAM_SEEK_SETTLE_TOLERANCE_SECONDS,
	isProgramSeekPendingSettled,
	isProgramSeekPointerInside,
	isProgramSeekPointerNear,
	programSeekBarKey,
	programSeekClampTime,
	programSeekDisplayedTime,
	programSeekHoverTolerance,
	programSeekMarkerLeftPercent,
	programSeekMarkerSpanPercent,
	programSeekTooltipData,
	resolveProgramSeekHover
} from '$lib/widgets/audio-player/ui/seek-parts/program-seek-model';

const bar: BroadcastProgramBar = {
	version: 1,
	mode: 'replay',
	broadcastId: 'demo-broadcast',
	programDurationSeconds: 220,
	canSeek: true,
	items: [],
	segments: []
};

const runs: BroadcastProgramBarRun[] = [
	{
		id: 'live:item-1:0',
		kind: 'item',
		itemId: 'item-1',
		itemIndex: 0,
		title: 'Глава 3. Тени на воде',
		audioStartSeconds: 0,
		programStartSeconds: 0,
		programEndSeconds: 100,
		playbackRate: 1
	},
	{
		id: 'gap:100:120',
		kind: 'gap',
		itemId: null,
		itemIndex: -1,
		title: '',
		audioStartSeconds: 0,
		programStartSeconds: 100,
		programEndSeconds: 120,
		playbackRate: 1
	},
	{
		id: 'seg:item-2',
		kind: 'item',
		itemId: 'item-2',
		itemIndex: 1,
		title: 'Интерлюдия',
		audioStartSeconds: 10,
		programStartSeconds: 120,
		programEndSeconds: 220,
		playbackRate: 1.5
	}
];

function marker(
	overrides: Partial<BroadcastProgressMarker> & { id: string }
): BroadcastProgressMarker {
	return {
		sourceId: overrides.id,
		kind: 'bookmark',
		programTimeSeconds: 0,
		endProgramTimeSeconds: null,
		localTimeSeconds: 0,
		itemId: 'item-1',
		itemTitle: 'Глава 3. Тени на воде',
		volumeTitle: 'Том 1',
		chapterBadge: 'Глава 3',
		label: 'Метка',
		caption: null,
		...overrides
	};
}

const markers = [
	marker({ id: 'bookmark-20', programTimeSeconds: 20 }),
	marker({
		id: 'range-50',
		kind: 'illustration',
		programTimeSeconds: 50,
		endProgramTimeSeconds: 60
	}),
	marker({ id: 'moment-200', kind: 'moment', programTimeSeconds: 200 })
];

describe('broadcast program seek model', () => {
	it('keys the bar and clamps program time to its duration', () => {
		assert.equal(programSeekBarKey(bar), 'demo-broadcast:replay:220');
		assert.equal(
			programSeekBarKey({ ...bar, programDurationSeconds: -5 }),
			'demo-broadcast:replay:0'
		);
		assert.equal(programSeekClampTime(150, 220), 150);
		assert.equal(programSeekClampTime(-5, 220), 0);
		assert.equal(programSeekClampTime(500, 220), 220);
		assert.equal(programSeekClampTime(Number.NaN, 220), 0);
		assert.equal(programSeekClampTime(50, 0), 0);
	});

	it('prefers draft, then pending, then the host time', () => {
		assert.equal(programSeekDisplayedTime(50, 40, 30, 220), 50);
		assert.equal(programSeekDisplayedTime(null, 40, 30, 220), 40);
		assert.equal(programSeekDisplayedTime(null, null, 30, 220), 30);
		assert.equal(programSeekDisplayedTime(500, null, 30, 220), 220);
		assert.equal(programSeekDisplayedTime(-5, null, 30, 220), 0);
		assert.equal(programSeekDisplayedTime(0, 40, 30, 220), 0);
	});

	it('maps program seconds to marker percents and range widths', () => {
		assert.equal(programSeekMarkerLeftPercent(110, 220), 50);
		assert.equal(programSeekMarkerLeftPercent(-10, 220), 0);
		assert.equal(programSeekMarkerLeftPercent(999, 220), 100);
		assert.equal(programSeekMarkerLeftPercent(50, 0), 0);
		const span = programSeekMarkerSpanPercent(markers[1], 220);
		assert.ok(Math.abs(span - (10 / 220) * 100) < 1e-9);
		assert.equal(programSeekMarkerSpanPercent(markers[0], 220), 0);
		assert.equal(programSeekMarkerSpanPercent(markers[2], 220), 0);
		assert.equal(programSeekMarkerSpanPercent(markers[1], 0), 0);
	});

	it('derives hover tolerance from the 10px hit slop', () => {
		assert.equal(programSeekHoverTolerance(220, 500), 4.4);
		assert.equal(programSeekHoverTolerance(220, 1), 2200);
		assert.equal(programSeekHoverTolerance(0, 500), 0);
		assert.equal(PROGRAM_SEEK_PENDING_TIMEOUT_MS, 4000);
	});

	it('resolves the hovered run and only the markers inside the hit slop', () => {
		assert.equal(
			resolveProgramSeekHover({ runs, markers, hoverTime: null, duration: 220, barWidth: 500 }),
			null
		);
		const hover = resolveProgramSeekHover({
			runs,
			markers,
			hoverTime: 56,
			duration: 220,
			barWidth: 500
		});
		assert.equal(hover?.programTime, 56);
		assert.equal(hover?.run?.id, 'live:item-1:0');
		assert.deepEqual(
			hover?.markers.map((item) => item.id),
			['range-50']
		);
		const edge = resolveProgramSeekHover({
			runs,
			markers,
			hoverTime: 64,
			duration: 220,
			barWidth: 500
		});
		assert.deepEqual(
			edge?.markers.map((item) => item.id),
			['range-50']
		);
		const outside = resolveProgramSeekHover({
			runs,
			markers,
			hoverTime: 65,
			duration: 220,
			barWidth: 500
		});
		assert.deepEqual(outside?.markers, []);
		assert.equal(
			resolveProgramSeekHover({ runs, markers, hoverTime: 56, duration: 220, barWidth: 0 })?.markers
				.length,
			0
		);
		assert.equal(
			resolveProgramSeekHover({ runs, markers, hoverTime: 56, duration: 0, barWidth: 500 })?.markers
				.length,
			0
		);
		const clamped = resolveProgramSeekHover({
			runs,
			markers,
			hoverTime: 999,
			duration: 220,
			barWidth: 500
		});
		assert.equal(clamped?.programTime, 220);
		assert.equal(clamped?.run?.id, 'seg:item-2');
	});

	it('builds tooltip data for items, gaps and playback rates', () => {
		assert.equal(programSeekTooltipData(null, 0), null);
		assert.deepEqual(programSeekTooltipData(runs[1], 110), {
			badge: 'Пауза',
			localTime: null,
			gapDuration: 20,
			rate: null
		});
		assert.deepEqual(programSeekTooltipData(runs[0], 50), {
			badge: 'Глава 3',
			localTime: 50,
			gapDuration: null,
			rate: null
		});
		assert.deepEqual(programSeekTooltipData(runs[2], 150), {
			badge: 'Интерлюдия',
			localTime: 55,
			gapDuration: null,
			rate: 1.5
		});
		assert.equal(programSeekTooltipData({ ...runs[2], playbackRate: 1.0005 }, 150)?.rate, null);
	});

	it('keeps the 2/4 px hover slop and the exact drag hit test apart', () => {
		const rect = { left: 100, right: 300, top: 50, bottom: 70 };
		assert.equal(isProgramSeekPointerNear(98, 50, rect), true);
		assert.equal(isProgramSeekPointerNear(97.9, 50, rect), false);
		assert.equal(isProgramSeekPointerNear(302, 70, rect), true);
		assert.equal(isProgramSeekPointerNear(302.1, 70, rect), false);
		assert.equal(isProgramSeekPointerNear(200, 46, rect), true);
		assert.equal(isProgramSeekPointerNear(200, 45.9, rect), false);
		assert.equal(isProgramSeekPointerNear(200, 74, rect), true);
		assert.equal(isProgramSeekPointerNear(200, 74.1, rect), false);
		assert.equal(isProgramSeekPointerInside(100, 50, rect), true);
		assert.equal(isProgramSeekPointerInside(99.9, 50, rect), false);
		assert.equal(isProgramSeekPointerInside(300, 70, rect), true);
		assert.equal(isProgramSeekPointerInside(300.1, 70, rect), false);
		assert.equal(isProgramSeekPointerInside(200, 49.9, rect), false);
		assert.equal(isProgramSeekPointerInside(200, 70.1, rect), false);
	});

	it('settles the pending seek within 1.25 seconds', () => {
		assert.equal(PROGRAM_SEEK_SETTLE_TOLERANCE_SECONDS, 1.25);
		assert.equal(isProgramSeekPendingSettled(100, 101.2), true);
		assert.equal(isProgramSeekPendingSettled(100, 101.25), true);
		assert.equal(isProgramSeekPendingSettled(100, 101.3), false);
		assert.equal(isProgramSeekPendingSettled(100, null), false);
	});
});
