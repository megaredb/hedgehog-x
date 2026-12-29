import { onDestroy } from 'svelte';
import { strings } from '$lib/shared/constants';
import type {
	BroadcastPlaylistItem,
	BroadcastProgramListenProgress
} from '$lib/entities/broadcast';
import {
	moveChapterIds,
	moveVolumeIds,
	reorderChapterIds,
	reorderVolumeIds,
	type ProgramVolumeGroup
} from './program-panel-groups';

export interface ProgramReorderSnapshot {
	volumeGroups: ProgramVolumeGroup[];
	activeItemId: string | null;
	progress: BroadcastProgramListenProgress;
	canReorder: boolean;
	onReorder?: (itemIds: string[]) => boolean | void | Promise<boolean | void>;
	onError: (message: string) => void;
	onAnnounce: (message: string) => void;
}

type PointerDragState = {
	kind: 'chapter' | 'volume';
	pointerId: number;
	startX: number;
	startY: number;
	moved: boolean;
	captureTarget: HTMLElement | null;
};

/**
 * Drag, drop and up/down reordering of the broadcast programme. All pure list
 * transforms live in program-panel-groups.ts; this module only tracks pointer /
 * drag state and reports the accepted order back to the panel.
 */
export function createProgramReorder(getSnapshot: () => ProgramReorderSnapshot) {
	let reordering = $state(false);
	let draggingItemId = $state<string | null>(null);
	let draggingVolumeKey = $state<string | null>(null);
	let dragOverItemId = $state<string | null>(null);
	let dragOverVolumeKey = $state<string | null>(null);
	let pointerDrag: PointerDragState | null = null;

	function volumeGroupForItem(itemId: string): ProgramVolumeGroup | undefined {
		return getSnapshot().volumeGroups.find((group) =>
			group.rows.some((row) => row.item.id === itemId)
		);
	}

	function isItemReorderable(item: BroadcastPlaylistItem): boolean {
		const snapshot = getSnapshot();
		return (
			snapshot.canReorder &&
			item.id !== snapshot.activeItemId &&
			!(snapshot.progress.byItemId.get(item.id)?.heard ?? false)
		);
	}

	function isVolumeReorderable(group: ProgramVolumeGroup): boolean {
		return (
			getSnapshot().canReorder &&
			group.rows.length > 0 &&
			group.rows.every((row) => isItemReorderable(row.item))
		);
	}

	function canMoveChapter(itemId: string, delta: -1 | 1): boolean {
		if (!getSnapshot().canReorder) return false;
		const group = volumeGroupForItem(itemId);
		if (!group) return false;
		const index = group.rows.findIndex((row) => row.item.id === itemId);
		const target = group.rows[index + delta];
		return Boolean(
			target && isItemReorderable(group.rows[index].item) && isItemReorderable(target.item)
		);
	}

	function canMoveVolume(groupIndex: number, delta: -1 | 1): boolean {
		const volumeGroups = getSnapshot().volumeGroups;
		const current = volumeGroups[groupIndex];
		const target = volumeGroups[groupIndex + delta];
		return Boolean(
			current && target && isVolumeReorderable(current) && isVolumeReorderable(target)
		);
	}

	async function commit(nextIds: string[], message: string) {
		const snapshot = getSnapshot();
		if (!snapshot.onReorder || reordering) return;
		reordering = true;
		snapshot.onError('');
		try {
			const ok = await snapshot.onReorder(nextIds);
			if (ok === false) {
				snapshot.onError(strings.broadcasts.programReorderError);
				return;
			}
			snapshot.onAnnounce(message);
		} catch {
			snapshot.onError(strings.broadcasts.programReorderError);
		} finally {
			reordering = false;
		}
	}

	function moveChapter(itemId: string, delta: -1 | 1) {
		if (reordering || !canMoveChapter(itemId, delta)) return;
		const result = moveChapterIds(getSnapshot().volumeGroups, itemId, delta);
		if (!result) return;
		void commit(result.ids, strings.broadcasts.programMoved(result.position));
	}

	function moveVolume(groupIndex: number, delta: -1 | 1) {
		if (reordering || !canMoveVolume(groupIndex, delta)) return;
		const result = moveVolumeIds(getSnapshot().volumeGroups, groupIndex, delta);
		if (!result) return;
		void commit(result.ids, strings.broadcasts.programVolumeMoved(result.position));
	}

	function clearDragState() {
		draggingItemId = null;
		draggingVolumeKey = null;
		dragOverItemId = null;
		dragOverVolumeKey = null;
	}

	function reorderChapterDrop(sourceId: string, targetId: string): boolean {
		const snapshot = getSnapshot();
		const source = volumeGroupForItem(sourceId);
		const group = volumeGroupForItem(targetId);
		if (!source || !group || source.key !== group.key || sourceId === targetId) return false;
		const sourceItem = source.rows.find((row) => row.item.id === sourceId)?.item;
		const targetItem = group.rows.find((row) => row.item.id === targetId)?.item;
		if (
			!sourceItem ||
			!targetItem ||
			!isItemReorderable(sourceItem) ||
			!isItemReorderable(targetItem)
		)
			return false;
		const result = reorderChapterIds(snapshot.volumeGroups, sourceId, targetId);
		if (!result) return false;
		void commit(result.ids, strings.broadcasts.programMoved(result.position));
		return true;
	}

	function reorderVolumeDrop(sourceKey: string, targetKey: string): boolean {
		const volumeGroups = getSnapshot().volumeGroups;
		const from = volumeGroups.findIndex((entry) => entry.key === sourceKey);
		const to = volumeGroups.findIndex((entry) => entry.key === targetKey);
		if (from < 0 || to < 0 || from === to) return false;
		if (!isVolumeReorderable(volumeGroups[from]) || !isVolumeReorderable(volumeGroups[to]))
			return false;
		const result = reorderVolumeIds(volumeGroups, sourceKey, targetKey);
		if (!result) return false;
		void commit(result.ids, strings.broadcasts.programVolumeMoved(result.position));
		return true;
	}

	function resetPointerDrag() {
		const drag = pointerDrag;
		pointerDrag = null;
		if (typeof window === 'undefined') return;
		if (drag?.captureTarget) {
			try {
				drag.captureTarget.releasePointerCapture(drag.pointerId);
			} catch {
				/* pointer capture already released */
			}
		}
		window.removeEventListener('pointermove', handlePointerDragMove);
		window.removeEventListener('pointerup', handlePointerDragEnd, true);
		window.removeEventListener('pointercancel', handlePointerDragCancel, true);
	}

	function beginPointerDrag(event: PointerEvent, kind: PointerDragState['kind']) {
		const captureTarget = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
		try {
			captureTarget?.setPointerCapture(event.pointerId);
		} catch {
			/* capture is best-effort; window listeners still work */
		}
		pointerDrag = {
			kind,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			moved: false,
			captureTarget
		};
		window.addEventListener('pointermove', handlePointerDragMove, { passive: false });
		window.addEventListener('pointerup', handlePointerDragEnd, true);
		window.addEventListener('pointercancel', handlePointerDragCancel, true);
	}

	function startChapterPointerDrag(event: PointerEvent, item: BroadcastPlaylistItem) {
		if (event.pointerType === 'mouse' || event.button !== 0) return;
		if (!isItemReorderable(item) || reordering) return;
		if (event.cancelable) event.preventDefault();
		draggingItemId = item.id;
		draggingVolumeKey = null;
		dragOverItemId = null;
		dragOverVolumeKey = null;
		beginPointerDrag(event, 'chapter');
	}

	function startVolumePointerDrag(event: PointerEvent, group: ProgramVolumeGroup) {
		if (event.pointerType === 'mouse' || event.button !== 0) return;
		if (!isVolumeReorderable(group) || reordering) return;
		if (event.cancelable) event.preventDefault();
		draggingVolumeKey = group.key;
		draggingItemId = null;
		dragOverVolumeKey = null;
		dragOverItemId = null;
		beginPointerDrag(event, 'volume');
	}

	function handlePointerDragMove(event: PointerEvent) {
		const drag = pointerDrag;
		if (!drag || event.pointerId !== drag.pointerId) return;
		if (!drag.moved) {
			if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return;
			drag.moved = true;
		}
		if (event.cancelable) event.preventDefault();
		const hit = document.elementFromPoint(event.clientX, event.clientY);
		const snapshot = getSnapshot();
		if (drag.kind === 'chapter') {
			if (!draggingItemId) return;
			const source = volumeGroupForItem(draggingItemId);
			const targetId =
				hit?.closest<HTMLElement>('[data-program-item-id]')?.dataset.programItemId ?? null;
			const targetItem = targetId
				? snapshot.volumeGroups
						.flatMap((group) => group.rows.map((row) => row.item))
						.find((item) => item.id === targetId)
				: null;
			const targetGroup = targetId ? volumeGroupForItem(targetId) : undefined;
			dragOverItemId =
				source &&
				targetItem &&
				targetGroup?.key === source.key &&
				targetId !== draggingItemId &&
				isItemReorderable(targetItem)
					? targetId
					: null;
			return;
		}
		if (!draggingVolumeKey) return;
		const targetKey =
			hit?.closest<HTMLElement>('[data-program-volume-key]')?.dataset.programVolumeKey ?? null;
		const source = snapshot.volumeGroups.find((group) => group.key === draggingVolumeKey);
		const target = snapshot.volumeGroups.find((group) => group.key === targetKey);
		dragOverVolumeKey =
			source &&
			target &&
			target.key !== source.key &&
			isVolumeReorderable(source) &&
			isVolumeReorderable(target)
				? target.key
				: null;
	}

	function handlePointerDragEnd(event: PointerEvent) {
		const drag = pointerDrag;
		if (!drag || event.pointerId !== drag.pointerId) return;
		const moved = drag.moved;
		const sourceItem = draggingItemId;
		const targetItem = dragOverItemId;
		const sourceVolume = draggingVolumeKey;
		const targetVolume = dragOverVolumeKey;
		resetPointerDrag();
		clearDragState();
		if (!moved) return;
		if (drag.kind === 'chapter' && sourceItem && targetItem)
			reorderChapterDrop(sourceItem, targetItem);
		if (drag.kind === 'volume' && sourceVolume && targetVolume)
			reorderVolumeDrop(sourceVolume, targetVolume);
	}

	function handlePointerDragCancel(event: PointerEvent) {
		if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
		resetPointerDrag();
		clearDragState();
	}

	onDestroy(resetPointerDrag);

	function startChapterDrag(event: DragEvent, item: BroadcastPlaylistItem) {
		if (pointerDrag) {
			event.preventDefault();
			return;
		}
		if (!isItemReorderable(item) || reordering) {
			event.preventDefault();
			return;
		}
		draggingItemId = item.id;
		draggingVolumeKey = null;
		dragOverItemId = null;
		dragOverVolumeKey = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', item.id);
		}
	}

	function overChapter(event: DragEvent, target: BroadcastPlaylistItem) {
		if (!draggingItemId || draggingItemId === target.id) return;
		const source = volumeGroupForItem(draggingItemId);
		const group = volumeGroupForItem(target.id);
		if (!source || !group || source.key !== group.key || !isItemReorderable(target)) return;
		event.preventDefault();
		dragOverItemId = target.id;
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
	}

	function dropChapter(event: DragEvent, target: BroadcastPlaylistItem) {
		if (!draggingItemId) return;
		event.preventDefault();
		const sourceId = draggingItemId;
		const volumeGroups = getSnapshot().volumeGroups;
		const source = volumeGroupForItem(sourceId);
		const group = volumeGroupForItem(target.id);
		clearDragState();
		if (!source || !group || source.key !== group.key || sourceId === target.id) return;
		const result = reorderChapterIds(volumeGroups, sourceId, target.id);
		if (!result) return;
		void commit(result.ids, strings.broadcasts.programMoved(result.position));
	}

	function startVolumeDrag(event: DragEvent, group: ProgramVolumeGroup) {
		if (pointerDrag) {
			event.preventDefault();
			return;
		}
		if (!isVolumeReorderable(group) || reordering) {
			event.preventDefault();
			return;
		}
		draggingVolumeKey = group.key;
		draggingItemId = null;
		dragOverVolumeKey = null;
		dragOverItemId = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', group.key);
		}
	}

	function overVolume(event: DragEvent, groupIndex: number) {
		if (!draggingVolumeKey) return;
		const volumeGroups = getSnapshot().volumeGroups;
		const source = volumeGroups.find((entry) => entry.key === draggingVolumeKey);
		const target = volumeGroups[groupIndex];
		if (
			!source ||
			!target ||
			source.key === target.key ||
			!isVolumeReorderable(source) ||
			!isVolumeReorderable(target)
		)
			return;
		event.preventDefault();
		dragOverVolumeKey = target.key;
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
	}

	function dropVolume(event: DragEvent, groupIndex: number) {
		if (!draggingVolumeKey) return;
		event.preventDefault();
		const volumeGroups = getSnapshot().volumeGroups;
		const from = volumeGroups.findIndex((entry) => entry.key === draggingVolumeKey);
		const target = volumeGroups[groupIndex];
		clearDragState();
		if (
			from < 0 ||
			!target ||
			from === groupIndex ||
			!isVolumeReorderable(volumeGroups[from]) ||
			!isVolumeReorderable(target)
		)
			return;
		const result = reorderVolumeIds(volumeGroups, draggingVolumeKey, target.key);
		if (!result) return;
		void commit(result.ids, strings.broadcasts.programVolumeMoved(result.position));
	}

	return {
		get reordering() {
			return reordering;
		},
		get draggingItemId() {
			return draggingItemId;
		},
		get draggingVolumeKey() {
			return draggingVolumeKey;
		},
		get dragOverItemId() {
			return dragOverItemId;
		},
		get dragOverVolumeKey() {
			return dragOverVolumeKey;
		},
		isItemReorderable,
		isVolumeReorderable,
		canMoveChapter,
		canMoveVolume,
		moveChapter,
		moveVolume,
		clearDragState,
		startChapterPointerDrag,
		startVolumePointerDrag,
		startChapterDrag,
		overChapter,
		dropChapter,
		startVolumeDrag,
		overVolume,
		dropVolume
	};
}

export type ProgramReorder = ReturnType<typeof createProgramReorder>;
