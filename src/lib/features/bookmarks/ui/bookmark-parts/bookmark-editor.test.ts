import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	editorDragEnd,
	editorDragStart,
	editorGeometry,
	editorInitialRange,
	editorKeydown,
	editorMaxDuration,
	editorNudge,
	editorProgramTime,
	editorRangeLabel,
	editorSavePayload,
	editorSecondsFromClientX,
	editorSetEnd,
	editorSetStart,
	editorToggleHasEnd,
	type EditorRange
} from './bookmark-editor';

const TARGET = {
	title: 'Глава 1',
	durationSeconds: 600,
	initialStart: 30,
	initialEnd: null,
	initialNote: null
};

describe('bookmark editor range', () => {
	it('derives the timeline length with safe minimums', () => {
		assert.equal(editorMaxDuration(0), 300);
		assert.equal(editorMaxDuration(null), 300);
		assert.equal(editorMaxDuration(5), 10);
		assert.equal(editorMaxDuration(123.4), 124);
		assert.equal(editorMaxDuration(900), 900);
	});

	it('restores the initial range, including the default 30s clip end', () => {
		assert.deepEqual(editorInitialRange(TARGET, 600), {
			startSeconds: 30,
			hasEnd: false,
			endSeconds: 60
		});
		assert.deepEqual(editorInitialRange({ ...TARGET, initialEnd: 80 }, 600), {
			startSeconds: 30,
			hasEnd: true,
			endSeconds: 80
		});
	});

	it('ignores an end before the start and clamps to the duration', () => {
		assert.deepEqual(editorInitialRange({ ...TARGET, initialEnd: 20 }, 600), {
			startSeconds: 30,
			hasEnd: false,
			endSeconds: 60
		});
		assert.deepEqual(editorInitialRange({ ...TARGET, initialEnd: 9999 }, 600), {
			startSeconds: 30,
			hasEnd: true,
			endSeconds: 600
		});
		assert.deepEqual(editorInitialRange({ ...TARGET, initialStart: -5 }, 600), {
			startSeconds: 0,
			hasEnd: false,
			endSeconds: 30
		});
		assert.deepEqual(editorInitialRange({ ...TARGET, initialStart: 5000 }, 600), {
			startSeconds: 599,
			hasEnd: false,
			endSeconds: 600
		});
	});

	it('clamps the start and keeps the end after it', () => {
		const range: EditorRange = { startSeconds: 30, hasEnd: true, endSeconds: 40 };
		assert.equal(editorSetStart(range, 50, 600).startSeconds, 50);
		assert.equal(editorSetStart(range, 50, 600).endSeconds, 80);
		assert.equal(editorSetStart(range, -10, 600).startSeconds, 0);
		assert.equal(editorSetStart(range, 9999, 600).startSeconds, 599);
		assert.equal(editorSetStart(range, 30, 600).endSeconds, 40);
	});

	it('keeps the end at least one second after the start', () => {
		const range: EditorRange = { startSeconds: 30, hasEnd: true, endSeconds: 40 };
		assert.equal(editorSetEnd(range, 10, 600).endSeconds, 31);
		assert.equal(editorSetEnd(range, 9999, 600).endSeconds, 600);
		assert.equal(editorSetEnd(range, 45.9, 600).endSeconds, 45);
	});

	it('toggles the end and seeds it when needed', () => {
		const range: EditorRange = { startSeconds: 30, hasEnd: false, endSeconds: 20 };
		const checked = editorToggleHasEnd(range, true, 600);
		assert.equal(checked.hasEnd, true);
		assert.equal(checked.endSeconds, 60);
		assert.equal(editorToggleHasEnd(range, false, 600).hasEnd, false);
	});

	it('drags the start handle without crossing the end handle', () => {
		const range: EditorRange = { startSeconds: 30, hasEnd: true, endSeconds: 40 };
		assert.equal(editorDragStart(range, 50, 600).startSeconds, 39);
		assert.equal(editorDragStart(range, 10, 600).startSeconds, 10);
		assert.equal(editorDragStart({ ...range, hasEnd: false }, 50, 600).startSeconds, 50);
	});

	it('drags the end handle without crossing the start handle', () => {
		const range: EditorRange = { startSeconds: 30, hasEnd: true, endSeconds: 40 };
		assert.equal(editorDragEnd(range, 10, 600).endSeconds, 31);
		assert.equal(editorDragEnd(range, 100, 600).endSeconds, 100);
		assert.equal(editorDragEnd(range, 9999, 600).endSeconds, 600);
	});

	it('nudges handles by 5s and 30s with shift', () => {
		const range: EditorRange = { startSeconds: 30, hasEnd: true, endSeconds: 80 };
		assert.equal(editorNudge(range, 'start', 5, 600).startSeconds, 35);
		assert.equal(editorNudge(range, 'start', -30, 600).startSeconds, 0);
		assert.equal(editorNudge(range, 'end', 5, 600).endSeconds, 85);
		assert.equal(editorNudge(range, 'end', -100, 600).endSeconds, 31);
		assert.equal(editorNudge(range, 'start', 100, 600).startSeconds, 79);
	});

	it('handles arrow, home and end keys for both handles', () => {
		const range: EditorRange = { startSeconds: 30, hasEnd: true, endSeconds: 80 };
		assert.equal(editorKeydown(range, 'start', 'ArrowRight', false, 600)?.startSeconds, 35);
		assert.equal(editorKeydown(range, 'start', 'ArrowRight', true, 600)?.startSeconds, 60);
		assert.equal(editorKeydown(range, 'start', 'ArrowLeft', false, 600)?.startSeconds, 25);
		assert.equal(editorKeydown(range, 'end', 'ArrowUp', false, 600)?.endSeconds, 85);
		assert.equal(editorKeydown(range, 'end', 'ArrowDown', true, 600)?.endSeconds, 50);
		assert.equal(editorKeydown(range, 'start', 'Home', false, 600)?.startSeconds, 0);
		assert.equal(editorKeydown(range, 'end', 'Home', false, 600)?.endSeconds, 31);
		assert.equal(editorKeydown(range, 'start', 'End', false, 600)?.startSeconds, 79);
		assert.equal(editorKeydown(range, 'end', 'End', false, 600)?.endSeconds, 600);
		assert.equal(editorKeydown(range, 'start', 'KeyA', false, 600), null);
	});

	it('puts End at the duration for a point mark and honours hasEnd for start', () => {
		const point: EditorRange = { startSeconds: 30, hasEnd: false, endSeconds: 60 };
		assert.equal(editorKeydown(point, 'start', 'End', false, 600)?.startSeconds, 599);
		assert.equal(editorKeydown(point, 'end', 'End', false, 600)?.endSeconds, 600);
	});

	it('computes timeline geometry and fragment duration', () => {
		const range: EditorRange = { startSeconds: 60, hasEnd: true, endSeconds: 120 };
		assert.deepEqual(editorGeometry(range, 600, 90), {
			leftPct: 10,
			widthPct: 10,
			endPct: 20,
			playheadPct: 15,
			fragmentDuration: 60
		});
		assert.deepEqual(editorGeometry({ ...range, hasEnd: false }, 600, 0), {
			leftPct: 10,
			widthPct: 0,
			endPct: 20,
			playheadPct: 0,
			fragmentDuration: 0
		});
		assert.equal(editorGeometry(range, 0, 90).leftPct, 0);
	});

	it('maps a pointer to seconds only with a measurable track', () => {
		assert.equal(editorSecondsFromClientX(250, { left: 100, width: 300 }, 600), 300);
		assert.equal(editorSecondsFromClientX(0, { left: 100, width: 300 }, 600), 0);
		assert.equal(editorSecondsFromClientX(9999, { left: 100, width: 300 }, 600), 600);
		assert.equal(editorSecondsFromClientX(250, null, 600), null);
		assert.equal(editorSecondsFromClientX(250, { left: 0, width: 0 }, 600), null);
	});

	it('formats the range badge and the save payload', () => {
		assert.equal(editorRangeLabel({ startSeconds: 30, hasEnd: false, endSeconds: 60 }), '0:30');
		assert.equal(
			editorRangeLabel({ startSeconds: 30, hasEnd: true, endSeconds: 90 }),
			'0:30 – 1:30 (1:00)'
		);
		assert.deepEqual(
			editorSavePayload({ startSeconds: 30, hasEnd: true, endSeconds: 90 }, '  цитата  '),
			{ timestampSeconds: 30, endTimestampSeconds: 90, note: 'цитата' }
		);
		assert.deepEqual(editorSavePayload({ startSeconds: 30, hasEnd: false, endSeconds: 90 }, ''), {
			timestampSeconds: 30,
			endTimestampSeconds: null,
			note: ''
		});
	});
});

describe('bookmark editor replay program time', () => {
	it('maps chapter-local seconds through the replay segment and clamps them', () => {
		const target = {
			...TARGET,
			programContext: {
				segmentId: 'seg',
				programStartSeconds: 100,
				programEndSeconds: 170,
				audioStartSeconds: 20,
				audioEndSeconds: 70,
				programDurationSeconds: 500,
				playbackRate: 2,
				chapterTitle: 'Глава 2'
			}
		};
		assert.equal(editorProgramTime(target, 20), 100);
		assert.equal(editorProgramTime(target, 45), 112.5);
		assert.equal(editorProgramTime(target, 70), 125);
		assert.equal(editorProgramTime(target, 500), 125);
		assert.equal(editorProgramTime(null, 45), null);
	});
});
