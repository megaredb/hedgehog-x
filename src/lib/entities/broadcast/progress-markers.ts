import { normalizeVersionId } from '$lib/entities/audio';
import { strings } from '$lib/shared/constants';
import {
	normalizeBroadcastPlaybackRate,
	type BroadcastPlaylistItem
} from '$lib/entities/broadcast/domain';
import type { BroadcastProgramMoment } from '$lib/entities/broadcast/moments';
import {
	broadcastProgramBarBadge,
	getBroadcastProgramBarRuns,
	type BroadcastProgramBar,
	type BroadcastProgramBarRun
} from '$lib/entities/broadcast/program-bar';

export type BroadcastProgressMarkerKind = 'bookmark' | 'moment' | 'illustration';

export interface BroadcastProgressBookmarkInput {
	id: string;
	chapterId?: string | null;
	versionId?: string | null;
	broadcastItemId?: string | null;
	timestampSeconds: number;
	endTimestampSeconds?: number | null;
	note?: string | null;
}

export interface BroadcastProgressMarker {
	id: string;
	sourceId: string;
	kind: BroadcastProgressMarkerKind;
	programTimeSeconds: number;
	/** Present for range bookmarks that stay within one program run. */
	endProgramTimeSeconds: number | null;
	localTimeSeconds: number;
	itemId: string;
	itemTitle: string;
	volumeTitle: string;
	chapterBadge: string;
	/** Moment title, illustration caption fallback or bookmark note. */
	label: string;
	caption: string | null;
}

export interface BuildBroadcastProgressMarkersInput {
	bar: BroadcastProgramBar;
	items: readonly BroadcastPlaylistItem[];
	moments?: readonly BroadcastProgramMoment[];
	bookmarks?: readonly BroadcastProgressBookmarkInput[];
}

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

export function getBroadcastBookmarkItemIds(
	bookmark: Pick<BroadcastProgressBookmarkInput, 'broadcastItemId' | 'chapterId' | 'versionId'>,
	items: readonly BroadcastPlaylistItem[]
): string[] {
	if (bookmark.broadcastItemId) {
		return items.some((item) => item.id === bookmark.broadcastItemId)
			? [bookmark.broadcastItemId]
			: [];
	}
	const version = normalizeVersionId(bookmark.versionId);
	return items
		.filter(
			(item) =>
				item.chapterId === bookmark.chapterId && normalizeVersionId(item.versionId) === version
		)
		.map((item) => item.id);
}

/**
 * Maps local chapter-audio timestamps to program-time markers for every item occurrence
 * in the currently rendered program bar. Recomputing from the latest bar/items makes
 * markers appear and disappear immediately after add/remove/reorder without a reload.
 */
export function buildBroadcastProgressMarkers(
	input: BuildBroadcastProgressMarkersInput
): BroadcastProgressMarker[] {
	const duration = Math.max(0, input.bar.programDurationSeconds);
	if (duration <= 0) return [];
	const itemById = new Map(input.items.map((item) => [item.id, item]));
	const runsByItem = new Map<string, BroadcastProgramBarRun[]>();
	for (const run of getBroadcastProgramBarRuns(input.bar)) {
		if (run.kind !== 'item' || !run.itemId) continue;
		const list = runsByItem.get(run.itemId) ?? [];
		list.push(run);
		runsByItem.set(run.itemId, list);
	}
	const markers = new Map<string, BroadcastProgressMarker>();

	function addMapped(
		kind: BroadcastProgressMarkerKind,
		sourceId: string,
		itemIds: readonly string[],
		localSeconds: number,
		label: string,
		caption: string | null,
		endLocalSeconds: number | null = null
	) {
		if (!Number.isFinite(localSeconds)) return;
		for (const itemId of itemIds) {
			for (const run of runsByItem.get(itemId) ?? []) {
				const rate = normalizeBroadcastPlaybackRate(run.playbackRate);
				const audioStart = run.audioStartSeconds ?? 0;
				const span = Math.max(0, run.programEndSeconds - run.programStartSeconds);
				const audioEnd = audioStart + span * rate;
				if (localSeconds < audioStart - 0.001 || localSeconds > audioEnd + 0.001) continue;
				const programTimeSeconds = clamp(
					run.programStartSeconds + (localSeconds - audioStart) / rate,
					run.programStartSeconds,
					run.programEndSeconds
				);
				let endProgramTimeSeconds: number | null = null;
				if (endLocalSeconds !== null && endLocalSeconds > localSeconds) {
					const end = clamp(
						run.programStartSeconds + (Math.min(endLocalSeconds, audioEnd) - audioStart) / rate,
						programTimeSeconds,
						run.programEndSeconds
					);
					if (end > programTimeSeconds + 0.001) endProgramTimeSeconds = end;
				}
				const id = `${kind}:${sourceId}:${itemId}:${run.id}`;
				markers.set(id, {
					id,
					sourceId,
					kind,
					programTimeSeconds,
					endProgramTimeSeconds,
					localTimeSeconds: Math.max(0, localSeconds),
					itemId,
					itemTitle: run.title,
					volumeTitle: itemById.get(itemId)?.volumeTitle ?? '',
					chapterBadge: broadcastProgramBarBadge(run.title),
					label,
					caption
				});
			}
		}
	}

	for (const moment of input.moments ?? []) {
		addMapped(
			moment.illustrationId ? 'illustration' : 'moment',
			moment.id,
			[moment.itemId],
			moment.showAtSeconds,
			moment.title || strings.player.momentFallback,
			moment.caption ?? null
		);
	}
	for (const bookmark of input.bookmarks ?? []) {
		addMapped(
			'bookmark',
			bookmark.id,
			getBroadcastBookmarkItemIds(bookmark, input.items),
			bookmark.timestampSeconds,
			bookmark.note?.trim() || strings.player.bookmarkFallback,
			null,
			bookmark.endTimestampSeconds ?? null
		);
	}
	return [...markers.values()].sort(
		(a, b) =>
			a.programTimeSeconds - b.programTimeSeconds ||
			a.kind.localeCompare(b.kind) ||
			a.id.localeCompare(b.id)
	);
}

export function broadcastProgressMarkerKindLabel(kind: BroadcastProgressMarkerKind): string {
	if (kind === 'bookmark') return strings.player.bookmarkFallback;
	if (kind === 'illustration') return strings.player.illustrationTitle;
	return strings.player.momentFallback;
}

/** Nearest markers to the hovered program time (ranges count while the pointer is inside). */
export function findBroadcastProgressMarkersNear(
	markers: readonly BroadcastProgressMarker[],
	programTimeSeconds: number,
	toleranceSeconds: number
): BroadcastProgressMarker[] {
	if (!Number.isFinite(programTimeSeconds) || !Number.isFinite(toleranceSeconds)) return [];
	const tolerance = Math.max(0, toleranceSeconds);
	return markers
		.map((marker) => {
			const start = marker.programTimeSeconds;
			const end = Math.max(start, marker.endProgramTimeSeconds ?? start);
			let distance = 0;
			if (programTimeSeconds < start) distance = start - programTimeSeconds;
			else if (programTimeSeconds > end) distance = programTimeSeconds - end;
			return { marker, distance };
		})
		.filter((entry) => entry.distance <= tolerance + 0.001)
		.sort(
			(a, b) => a.distance - b.distance || a.marker.programTimeSeconds - b.marker.programTimeSeconds
		)
		.map((entry) => entry.marker);
}

export function isBroadcastProgressMarkerReached(
	marker: Pick<BroadcastProgressMarker, 'programTimeSeconds'>,
	programTimeSeconds: number
): boolean {
	return marker.programTimeSeconds <= Math.max(0, programTimeSeconds) + 0.05;
}

export function isBroadcastProgressMarkerRevealed(
	marker: Pick<BroadcastProgressMarker, 'kind' | 'programTimeSeconds'>,
	programTimeSeconds: number,
	spoilersHidden: boolean
): boolean {
	if (marker.kind === 'bookmark') return true;
	return !spoilersHidden || isBroadcastProgressMarkerReached(marker, programTimeSeconds);
}
