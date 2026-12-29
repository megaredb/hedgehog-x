import type { BroadcastPlaylistItem } from '$lib/entities/broadcast';

/** One volume block of the programme: its playlist rows in flat display order. */
export interface ProgramVolumeGroup {
	key: string;
	bookTitle: string;
	volumeTitle: string;
	coverUrl: string | null | undefined;
	volumeDurationSeconds: number | undefined;
	rows: Array<{ item: BroadcastPlaylistItem; index: number }>;
}

/** `position` is the 1-based place for the «перемещено на N» announcement. */
export interface ProgramReorderResult {
	ids: string[];
	position: number;
}

/** Groups an already sorted playlist by book+volume, keeping flat row indexes. */
export function groupProgramByVolume(
	ordered: readonly BroadcastPlaylistItem[]
): ProgramVolumeGroup[] {
	const groups = new Map<string, ProgramVolumeGroup>();
	for (const [index, item] of ordered.entries()) {
		const key = `${item.bookId}:${item.volumeId}`;
		let group = groups.get(key);
		if (!group) {
			group = {
				key,
				bookTitle: item.bookTitle,
				volumeTitle: item.volumeTitle,
				coverUrl: item.volumeCoverUrl,
				volumeDurationSeconds: item.volumeDurationSeconds,
				rows: []
			};
			groups.set(key, group);
		}
		group.rows.push({ item, index });
	}
	return [...groups.values()];
}

function flattenWithOverride(
	groups: readonly ProgramVolumeGroup[],
	override: { key: string; ids: readonly string[] }
): string[] {
	return groups.flatMap((group) =>
		group.key === override.key ? [...override.ids] : group.rows.map((row) => row.item.id)
	);
}

function reorderInGroup(
	groups: readonly ProgramVolumeGroup[],
	group: ProgramVolumeGroup,
	from: number,
	to: number
): ProgramReorderResult | null {
	const ids = group.rows.map((row) => row.item.id);
	if (from === to || from < 0 || from >= ids.length || to < 0 || to >= ids.length) return null;
	const [moved] = ids.splice(from, 1);
	if (!moved) return null;
	ids.splice(to, 0, moved);
	const nextIds = flattenWithOverride(groups, { key: group.key, ids });
	// The announcement uses the flat programme position, exactly like indexOf in the old panel.
	return { ids: nextIds, position: nextIds.indexOf(moved) + 1 };
}

function reorderVolumeBlocks(
	groups: readonly ProgramVolumeGroup[],
	from: number,
	to: number
): ProgramReorderResult | null {
	if (from === to || from < 0 || from >= groups.length || to < 0 || to >= groups.length)
		return null;
	const blocks = groups.map((group) => group.rows.map((row) => row.item.id));
	const [block] = blocks.splice(from, 1);
	if (!block) return null;
	blocks.splice(to, 0, block);
	return { ids: blocks.flat(), position: to + 1 };
}

/** A chapter was moved one step inside its own volume. */
export function moveChapterIds(
	groups: readonly ProgramVolumeGroup[],
	itemId: string,
	delta: -1 | 1
): ProgramReorderResult | null {
	for (const group of groups) {
		const from = group.rows.findIndex((row) => row.item.id === itemId);
		if (from < 0) continue;
		return reorderInGroup(groups, group, from, from + delta);
	}
	return null;
}

/** A chapter was dropped onto another chapter of the same volume. */
export function reorderChapterIds(
	groups: readonly ProgramVolumeGroup[],
	sourceId: string,
	targetId: string
): ProgramReorderResult | null {
	for (const group of groups) {
		const from = group.rows.findIndex((row) => row.item.id === sourceId);
		if (from < 0) continue;
		const to = group.rows.findIndex((row) => row.item.id === targetId);
		return reorderInGroup(groups, group, from, to);
	}
	return null;
}

/** A volume block was moved one step in the flat programme. */
export function moveVolumeIds(
	groups: readonly ProgramVolumeGroup[],
	groupIndex: number,
	delta: -1 | 1
): ProgramReorderResult | null {
	return reorderVolumeBlocks(groups, groupIndex, groupIndex + delta);
}

/** A volume block was dropped onto another volume block. */
export function reorderVolumeIds(
	groups: readonly ProgramVolumeGroup[],
	sourceKey: string,
	targetKey: string
): ProgramReorderResult | null {
	const from = groups.findIndex((group) => group.key === sourceKey);
	const to = groups.findIndex((group) => group.key === targetKey);
	if (from < 0 || to < 0) return null;
	return reorderVolumeBlocks(groups, from, to);
}
