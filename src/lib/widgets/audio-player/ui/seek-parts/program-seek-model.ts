import {
	broadcastProgramBarBadge,
	broadcastProgramBarLocalTime,
	findBroadcastProgramBarRun,
	findBroadcastProgressMarkersNear,
	type BroadcastProgramBar,
	type BroadcastProgramBarRun,
	type BroadcastProgressMarker
} from '$lib/entities/broadcast';

/** While a live seek is in flight the cursor stays at the committed position. */
export const PROGRAM_SEEK_PENDING_TIMEOUT_MS = 4000;
/** A host echo within this many seconds settles the pending cursor. */
export const PROGRAM_SEEK_SETTLE_TOLERANCE_SECONDS = 1.25;
/** Pointer slop around the hover hit area (CSS px): ±2 horizontally, ±4 vertically. */
export const PROGRAM_SEEK_HOVER_SLOP_X_PX = 2;
export const PROGRAM_SEEK_HOVER_SLOP_Y_PX = 4;
/** Horizontal hit slop around a marker, in CSS px. */
export const PROGRAM_SEEK_MARKER_HIT_SLOP_PX = 10;

export interface ProgramSeekRect {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

export interface ProgramSeekTooltipData {
	badge: string;
	localTime: number | null;
	gapDuration: number | null;
	rate: number | null;
}

export interface ProgramSeekHover {
	programTime: number;
	run: BroadcastProgramBarRun | null;
	markers: BroadcastProgressMarker[];
}

/** Identity of the rendered program bar; resetting drafts/hover keys off it. */
export function programSeekBarKey(bar: BroadcastProgramBar): string {
	return `${bar.broadcastId}:${bar.mode}:${Math.max(0, bar.programDurationSeconds)}`;
}

/** Clamps a program timestamp to the bar, mapping non-finite input to 0. */
export function programSeekClampTime(programTime: number, duration: number): number {
	return Math.max(0, Math.min(Number.isFinite(programTime) ? programTime : 0, duration));
}

/** The time the cursor shows: local draft, then committed pending, then the host. */
export function programSeekDisplayedTime(
	draftProgramTime: number | null,
	pendingProgramTime: number | null,
	safeProgramTime: number,
	duration: number
): number {
	return Math.max(0, Math.min(draftProgramTime ?? pendingProgramTime ?? safeProgramTime, duration));
}

/** Marker X position in percent, clamped to the track. */
export function programSeekMarkerLeftPercent(programSeconds: number, duration: number): number {
	if (!Number.isFinite(programSeconds) || !Number.isFinite(duration) || duration <= 0) return 0;
	return Math.max(0, Math.min(100, (programSeconds / duration) * 100));
}

/** Width of a range marker in percent points; zero for point markers and empty tracks. */
export function programSeekMarkerSpanPercent(
	marker: Pick<BroadcastProgressMarker, 'programTimeSeconds' | 'endProgramTimeSeconds'>,
	duration: number
): number {
	const end = marker.endProgramTimeSeconds;
	if (!end || end <= marker.programTimeSeconds || !Number.isFinite(duration) || duration <= 0) {
		return 0;
	}
	return Math.max(0, ((end - marker.programTimeSeconds) / duration) * 100);
}

/** Seconds of program time covered by the 10 px marker hit area. */
export function programSeekHoverTolerance(duration: number, barWidth: number): number {
	return (PROGRAM_SEEK_MARKER_HIT_SLOP_PX / Math.max(1, barWidth)) * duration;
}

/** Everything the hover state needs: clamped time, the run under it and nearby markers. */
export function resolveProgramSeekHover(input: {
	runs: readonly BroadcastProgramBarRun[];
	markers: readonly BroadcastProgressMarker[];
	hoverTime: number | null;
	duration: number;
	barWidth: number;
}): ProgramSeekHover | null {
	if (input.hoverTime === null) return null;
	const programTime = Math.max(0, Math.min(input.hoverTime, input.duration));
	const run = findBroadcastProgramBarRun(input.runs, input.hoverTime);
	const markers =
		input.duration > 0 && input.barWidth > 0
			? findBroadcastProgressMarkersNear(
					input.markers,
					programTime,
					programSeekHoverTolerance(input.duration, input.barWidth)
				)
			: [];
	return { programTime, run, markers };
}

/** Badge/local time/rate for the hover tooltip; pause gaps report their length. */
export function programSeekTooltipData(
	run: BroadcastProgramBarRun | null,
	programTime: number
): ProgramSeekTooltipData | null {
	if (!run) return null;
	if (run.kind === 'gap') {
		return {
			badge: 'Пауза',
			localTime: null,
			gapDuration: Math.max(0, run.programEndSeconds - run.programStartSeconds),
			rate: null
		};
	}
	return {
		badge: broadcastProgramBarBadge(run.title),
		localTime: broadcastProgramBarLocalTime(run, programTime),
		gapDuration: null,
		rate: Math.abs(run.playbackRate - 1) > 0.001 ? run.playbackRate : null
	};
}

/** Hover geometry grows by a 2/4 px slop so the tooltip does not flicker at edges. */
export function isProgramSeekPointerNear(
	clientX: number,
	clientY: number,
	rect: ProgramSeekRect
): boolean {
	return (
		clientX >= rect.left - PROGRAM_SEEK_HOVER_SLOP_X_PX &&
		clientX <= rect.right + PROGRAM_SEEK_HOVER_SLOP_X_PX &&
		clientY >= rect.top - PROGRAM_SEEK_HOVER_SLOP_Y_PX &&
		clientY <= rect.bottom + PROGRAM_SEEK_HOVER_SLOP_Y_PX
	);
}

/** Exact hit test used when a pointer drag finishes. */
export function isProgramSeekPointerInside(
	clientX: number,
	clientY: number,
	rect: ProgramSeekRect
): boolean {
	return (
		clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom
	);
}

/** True once the host's program time reaches the optimistic pending position. */
export function isProgramSeekPendingSettled(
	safeProgramTime: number,
	pendingProgramTime: number | null
): boolean {
	return (
		pendingProgramTime !== null &&
		Math.abs(safeProgramTime - pendingProgramTime) <= PROGRAM_SEEK_SETTLE_TOLERANCE_SECONDS
	);
}

/**
 * An open dialog/drawer that does not contain the program bar covers the bar.
 * Hover from the window-level pointermove listener must not show a seek tooltip
 * over that overlay (nor after it closes, until the pointer actually returns).
 */
export function hasBlockingProgramSeekOverlay(root: Element): boolean {
	if (typeof document === 'undefined') return false;
	const overlays = document.querySelectorAll<HTMLElement>(
		'[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open]'
	);
	for (const overlay of overlays) {
		if (!overlay.isConnected || overlay.contains(root)) continue;
		if (overlay.getAttribute('aria-hidden') === 'true') continue;
		const style = getComputedStyle(overlay);
		if (style.display === 'none' || style.visibility === 'hidden') continue;
		if (overlay.getClientRects().length === 0) continue;
		return true;
	}
	return false;
}
