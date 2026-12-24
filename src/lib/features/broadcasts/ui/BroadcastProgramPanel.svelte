<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		ArrowDown,
		ArrowUp,
		ChevronRight,
		GripVertical,
		ImageOff,
		ListMusic,
		Loader2,
		Plus,
		X
	} from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import { sortBroadcastPlaylist, type BroadcastPlaylistItem } from '$lib/entities/broadcast';
	import type { BroadcastProgramListenProgress } from '$lib/entities/broadcast';
	import { MAX_BROADCAST_ITEMS } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { cn } from '$lib/shared/lib/utils';
	import { pluralRu } from '$lib/shared/lib/utils';
	import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';
	import BroadcastChapterPickerDialog from '$lib/features/broadcasts/ui/BroadcastChapterPickerDialog.svelte';
	import BroadcastProgressRing from '$lib/features/broadcasts/ui/BroadcastProgressRing.svelte';

	interface Props {
		items: BroadcastPlaylistItem[];
		currentItemId: string | null;
		kind: string;
		progress: BroadcastProgramListenProgress;
		library?: PickerBook[];
		canSwitch?: boolean;
		canEdit?: boolean;
		onSwitch?: (itemId: string) => boolean | void | Promise<boolean | void>;
		onAdd?: (chapterIds: string[]) => boolean | void | Promise<boolean | void>;
		onRemove?: (itemId: string) => boolean | void | Promise<boolean | void>;
		onReorder?: (itemIds: string[]) => boolean | void | Promise<boolean | void>;
	}

	let {
		items,
		currentItemId,
		kind,
		progress,
		library = [],
		canSwitch = false,
		canEdit = false,
		onSwitch,
		onAdd,
		onRemove,
		onReorder
	}: Props = $props();

	interface ProgramVolumeGroup {
		key: string;
		bookTitle: string;
		volumeTitle: string;
		coverUrl: string | null | undefined;
		volumeDurationSeconds: number | undefined;
		rows: Array<{ item: BroadcastPlaylistItem; index: number }>;
	}

	let switchingItemId = $state<string | null>(null);
	let adding = $state(false);
	let removingItemId = $state<string | null>(null);
	let reordering = $state(false);
	let draggingItemId = $state<string | null>(null);
	let draggingVolumeKey = $state<string | null>(null);
	let dragOverItemId = $state<string | null>(null);
	let dragOverVolumeKey = $state<string | null>(null);
	let dialogOpen = $state(false);
	let actionError = $state('');
	let announcement = $state('');
	type PointerDragState = {
		kind: 'chapter' | 'volume';
		pointerId: number;
		startX: number;
		startY: number;
		moved: boolean;
		captureTarget: HTMLElement | null;
	};
	let pointerDrag: PointerDragState | null = null;

	const ordered = $derived(sortBroadcastPlaylist(items));
	const activeItemId = $derived(currentItemId ?? ordered[0]?.id ?? null);
	const remainingSlots = $derived(Math.max(0, MAX_BROADCAST_ITEMS - ordered.length));
	const canEditProgram = $derived(canEdit && Boolean(onAdd) && library.length > 0);
	const reorderableCount = $derived(
		ordered.filter(
			(item) => item.id !== activeItemId && !(progress.byItemId.get(item.id)?.heard ?? false)
		).length
	);
	const canReorderProgram = $derived(canEdit && Boolean(onReorder) && reorderableCount > 1);
	const currentBadge = $derived(
		kind === 'live'
			? strings.broadcasts.pageProgramBadgeLive
			: kind === 'published'
				? strings.broadcasts.pageProgramBadgeReplay
				: kind === 'scheduled'
					? strings.broadcasts.pageProgramBadgeScheduled
					: strings.broadcasts.pageProgramBadgeFinished
	);
	const volumeGroups = $derived.by(() => {
		const groups = new SvelteMap<string, ProgramVolumeGroup>();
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
	});
	const lockedChapterIds = $derived.by(() => {
		const ids = new SvelteSet<string>();
		for (const item of ordered) {
			const itemProgress = progress.byItemId.get(item.id);
			if (item.id === activeItemId || itemProgress?.heard) ids.add(item.chapterId);
		}
		return [...ids];
	});
	const currentChapterId = $derived(
		ordered.find((item) => item.id === activeItemId)?.chapterId ?? null
	);
	const chapterProgressById = $derived.by(() => {
		const result: Record<string, number> = {};
		for (const item of ordered) {
			const percent = progress.byItemId.get(item.id)?.percent ?? 0;
			result[item.chapterId] = Math.max(result[item.chapterId] ?? 0, percent);
		}
		return result;
	});

	function itemAria(item: BroadcastPlaylistItem, isCurrent: boolean, heard: boolean): string {
		if (isCurrent) return currentBadge;
		if (canSwitch) {
			return `${heard ? 'Прослушано. ' : ''}${strings.broadcasts.pageProgramSwitchAria(item.title)}`;
		}
		return heard ? `Прослушано: ${item.title}` : item.title;
	}

	async function handleSwitch(itemId: string) {
		if (!onSwitch || switchingItemId || !canSwitch) return;
		switchingItemId = itemId;
		actionError = '';
		try {
			const ok = await onSwitch(itemId);
			if (ok === false) actionError = strings.broadcasts.pageProgramSwitchError;
		} catch {
			actionError = strings.broadcasts.pageProgramSwitchError;
		} finally {
			switchingItemId = null;
		}
	}

	async function handleApplySelection(selectedChapterIds: string[]) {
		if (!onAdd || adding) return;
		const selected = new Set(selectedChapterIds);
		const locked = new Set(lockedChapterIds);
		const currentItems = ordered;
		const removals = currentItems.filter(
			(item) =>
				!selected.has(item.chapterId) && !locked.has(item.chapterId) && item.id !== activeItemId
		);
		const existingChapterIds = new Set(currentItems.map((item) => item.chapterId));
		const additions = selectedChapterIds.filter((chapterId) => !existingChapterIds.has(chapterId));
		if (removals.length === 0 && additions.length === 0) return;
		adding = true;
		actionError = '';
		try {
			for (const item of removals) {
				if (!onRemove) {
					actionError = strings.broadcasts.programRemoveError;
					return;
				}
				const ok = await onRemove(item.id);
				if (ok === false) {
					actionError = strings.broadcasts.programRemoveError;
					return;
				}
			}
			if (additions.length > 0) {
				const ok = await onAdd(additions);
				if (ok === false) {
					actionError = strings.broadcasts.programAddError;
					return;
				}
			}
			const count = currentItems.length - removals.length + additions.length;
			announcement = strings.broadcasts.programSelectionApplied(
				`${count} ${pluralRu(count, ...strings.broadcasts.programChapterForms)}`
			);
		} catch {
			actionError = strings.broadcasts.programAddError;
		} finally {
			adding = false;
		}
	}

	async function handleRemove(item: BroadcastPlaylistItem) {
		if (!onRemove || removingItemId || !item.id) return;
		removingItemId = item.id;
		actionError = '';
		try {
			const ok = await onRemove(item.id);
			if (ok === false) {
				actionError = strings.broadcasts.programRemoveError;
				return;
			}
			announcement = strings.broadcasts.programRemoved(item.title);
		} catch {
			actionError = strings.broadcasts.programRemoveError;
		} finally {
			removingItemId = null;
		}
	}

	function volumeGroupForItem(itemId: string): ProgramVolumeGroup | undefined {
		return volumeGroups.find((group) => group.rows.some((row) => row.item.id === itemId));
	}

	function isItemReorderable(item: BroadcastPlaylistItem): boolean {
		const itemProgress = progress.byItemId.get(item.id);
		return canReorderProgram && item.id !== activeItemId && !(itemProgress?.heard ?? false);
	}

	function isVolumeReorderable(group: ProgramVolumeGroup): boolean {
		return (
			canReorderProgram &&
			group.rows.length > 0 &&
			group.rows.every((row) => isItemReorderable(row.item))
		);
	}

	function canMoveChapter(itemId: string, delta: -1 | 1): boolean {
		if (!canReorderProgram) return false;
		const group = volumeGroupForItem(itemId);
		if (!group) return false;
		const index = group.rows.findIndex((row) => row.item.id === itemId);
		const target = group.rows[index + delta];
		return Boolean(
			target && isItemReorderable(group.rows[index].item) && isItemReorderable(target.item)
		);
	}

	function canMoveVolume(groupIndex: number, delta: -1 | 1): boolean {
		const current = volumeGroups[groupIndex];
		const target = volumeGroups[groupIndex + delta];
		return Boolean(
			current && target && isVolumeReorderable(current) && isVolumeReorderable(target)
		);
	}

	async function handleReorder(nextIds: string[], message: string) {
		if (!onReorder || reordering) return;
		reordering = true;
		actionError = '';
		try {
			const ok = await onReorder(nextIds);
			if (ok === false) {
				actionError = strings.broadcasts.programReorderError;
				return;
			}
			announcement = message;
		} catch {
			actionError = strings.broadcasts.programReorderError;
		} finally {
			reordering = false;
		}
	}

	function moveChapter(itemId: string, delta: -1 | 1) {
		if (reordering || !canMoveChapter(itemId, delta)) return;
		const group = volumeGroupForItem(itemId);
		if (!group) return;
		const ids = group.rows.map((row) => row.item.id);
		const from = ids.indexOf(itemId);
		if (from < 0) return;
		const [moved] = ids.splice(from, 1);
		if (!moved) return;
		ids.splice(from + delta, 0, moved);
		const next = volumeGroups.flatMap((entry) =>
			entry.key === group.key ? ids : entry.rows.map((row) => row.item.id)
		);
		void handleReorder(next, strings.broadcasts.programMoved(next.indexOf(itemId) + 1));
	}

	function moveVolume(groupIndex: number, delta: -1 | 1) {
		if (reordering || !canMoveVolume(groupIndex, delta)) return;
		const blocks = volumeGroups.map((group) => group.rows.map((row) => row.item.id));
		const [block] = blocks.splice(groupIndex, 1);
		if (!block) return;
		const to = groupIndex + delta;
		blocks.splice(to, 0, block);
		void handleReorder(blocks.flat(), strings.broadcasts.programVolumeMoved(to + 1));
	}

	function clearDragState() {
		draggingItemId = null;
		draggingVolumeKey = null;
		dragOverItemId = null;
		dragOverVolumeKey = null;
	}

	function reorderChapterDrop(sourceId: string, targetId: string): boolean {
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
		const ids = source.rows.map((row) => row.item.id);
		const from = ids.indexOf(sourceId);
		const to = ids.indexOf(targetId);
		if (from < 0 || to < 0) return false;
		const [moved] = ids.splice(from, 1);
		if (!moved) return false;
		ids.splice(to, 0, moved);
		const next = volumeGroups.flatMap((entry) =>
			entry.key === source.key ? ids : entry.rows.map((row) => row.item.id)
		);
		void handleReorder(next, strings.broadcasts.programMoved(next.indexOf(sourceId) + 1));
		return true;
	}

	function reorderVolumeDrop(sourceKey: string, targetKey: string): boolean {
		const from = volumeGroups.findIndex((entry) => entry.key === sourceKey);
		const to = volumeGroups.findIndex((entry) => entry.key === targetKey);
		if (from < 0 || to < 0 || from === to) return false;
		if (!isVolumeReorderable(volumeGroups[from]) || !isVolumeReorderable(volumeGroups[to]))
			return false;
		const blocks = volumeGroups.map((group) => group.rows.map((row) => row.item.id));
		const [block] = blocks.splice(from, 1);
		if (!block) return false;
		blocks.splice(to, 0, block);
		void handleReorder(blocks.flat(), strings.broadcasts.programVolumeMoved(to + 1));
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
		if (drag.kind === 'chapter') {
			if (!draggingItemId) return;
			const source = volumeGroupForItem(draggingItemId);
			const targetId =
				hit?.closest<HTMLElement>('[data-program-item-id]')?.dataset.programItemId ?? null;
			const targetItem = targetId ? ordered.find((item) => item.id === targetId) : null;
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
		const source = volumeGroups.find((group) => group.key === draggingVolumeKey);
		const target = volumeGroups.find((group) => group.key === targetKey);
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
		const source = volumeGroupForItem(sourceId);
		const group = volumeGroupForItem(target.id);
		clearDragState();
		if (!source || !group || source.key !== group.key || sourceId === target.id) return;
		const ids = source.rows.map((row) => row.item.id);
		const from = ids.indexOf(sourceId);
		const to = ids.indexOf(target.id);
		if (from < 0 || to < 0) return;
		const [moved] = ids.splice(from, 1);
		if (!moved) return;
		ids.splice(to, 0, moved);
		const next = volumeGroups.flatMap((entry) =>
			entry.key === source.key ? ids : entry.rows.map((row) => row.item.id)
		);
		void handleReorder(next, strings.broadcasts.programMoved(next.indexOf(sourceId) + 1));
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
		const blocks = volumeGroups.map((group) => group.rows.map((row) => row.item.id));
		const [moved] = blocks.splice(from, 1);
		if (!moved) return;
		blocks.splice(groupIndex, 0, moved);
		void handleReorder(blocks.flat(), strings.broadcasts.programVolumeMoved(groupIndex + 1));
	}
</script>

<section
	class="overflow-hidden rounded-2xl border border-border/50 bg-muted/10"
	aria-labelledby="broadcast-program-heading"
>
	<div class="flex min-h-11 items-center justify-between gap-2 px-3 py-1.5">
		<h3 id="broadcast-program-heading" class="flex items-center gap-1.5 text-xs font-bold">
			<ListMusic class="h-3.5 w-3.5 text-muted-foreground" />
			{strings.broadcasts.pageProgramHeading}
		</h3>
		{#if canEditProgram}
			<Button
				variant="outline"
				size="sm"
				class="h-7 shrink-0 gap-1 px-2 text-[10px]"
				disabled={adding}
				onclick={() => (dialogOpen = true)}
			>
				{#if adding}<Loader2 class="size-3 animate-spin" />{:else}<Plus class="size-3" />{/if}
				{strings.broadcasts.programDialogTitle}
			</Button>
		{/if}
	</div>
	{#if canSwitch && ordered.length > 0}
		<p class="px-3 pb-1 text-[10px] text-muted-foreground">
			{strings.broadcasts.pageProgramSwitchHint}
		</p>
	{/if}
	{#if canReorderProgram}
		<p class="px-3 pb-1 text-[10px] text-muted-foreground">
			{strings.broadcasts.programReorderHint}
		</p>
	{/if}
	{#if actionError}
		<p
			class="mx-3 mb-2 rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive"
			role="alert"
		>
			{actionError}
		</p>
	{/if}
	{#if ordered.length === 0}
		<p class="px-3 pb-3 text-[11px] text-muted-foreground">
			{strings.broadcasts.pageProgramEmpty}
		</p>
	{:else}
		<div class="space-y-2 px-2 pb-2">
			{#each volumeGroups as group, groupIndex (group.key)}
				{@const volumeReorderable = isVolumeReorderable(group)}
				<div
					role="group"
					data-program-volume-key={group.key}
					aria-label={group.volumeTitle}
					class={cn(
						'overflow-hidden rounded-xl border border-border/60 bg-background/45',
						dragOverVolumeKey === group.key && 'ring-2 ring-primary/60'
					)}
					ondragover={(event) => overVolume(event, groupIndex)}
					ondrop={(event) => dropVolume(event, groupIndex)}
				>
					<div class="flex items-center gap-2.5 bg-muted/30 px-2.5 py-2">
						{#if canReorderProgram}
							{#if volumeReorderable}
								<button
									type="button"
									draggable="true"
									class="flex w-5 shrink-0 cursor-grab touch-none items-center justify-center self-stretch rounded text-muted-foreground/70 transition select-none hover:bg-muted hover:text-foreground active:cursor-grabbing disabled:opacity-30"
									disabled={reordering}
									aria-label={strings.broadcasts.programVolumeDragAria(group.volumeTitle)}
									title={strings.broadcasts.programVolumeDragAria(group.volumeTitle)}
									onpointerdown={(event) => startVolumePointerDrag(event, group)}
									ondragstart={(event) => startVolumeDrag(event, group)}
									ondragend={clearDragState}
								>
									<GripVertical class="size-4" />
								</button>
							{:else}
								<span class="w-5 shrink-0" aria-hidden="true"></span>
							{/if}
						{/if}
						{#if group.coverUrl}
							<img
								src={group.coverUrl}
								alt={group.volumeTitle}
								class="h-14 w-10 shrink-0 rounded-md border border-border/50 object-cover"
								loading="lazy"
							/>
						{:else}
							<span
								class="flex h-14 w-10 shrink-0 items-center justify-center rounded-md border border-border/50 bg-muted"
							>
								<ImageOff class="h-4 w-4 text-muted-foreground/50" />
							</span>
						{/if}
						<div class="min-w-0 flex-1">
							<p class="text-[8px] font-bold tracking-wide text-muted-foreground uppercase">
								{group.bookTitle}
							</p>
							<p class="truncate text-xs font-bold" title={group.volumeTitle}>
								{group.volumeTitle}
							</p>
							<p
								class="mt-0.5 flex flex-wrap items-center gap-x-1 text-[9px] text-muted-foreground"
							>
								<span>
									{group.rows.length}
									{pluralRu(group.rows.length, ...strings.broadcasts.programChapterForms)} в программе
								</span>
								{#if group.volumeDurationSeconds && group.volumeDurationSeconds > 0}
									<span aria-hidden="true">·</span>
									<span>
										{strings.broadcasts.programVolumeTotal(
											formatDuration(group.volumeDurationSeconds)
										)}
									</span>
								{/if}
							</p>
						</div>
						{#if canReorderProgram && volumeReorderable}
							<div class="flex shrink-0 flex-col gap-0.5">
								<button
									type="button"
									class="grid h-4 w-5 place-items-center rounded text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
									disabled={reordering || !canMoveVolume(groupIndex, -1)}
									onclick={() => moveVolume(groupIndex, -1)}
									aria-label={strings.broadcasts.programVolumeMoveUpAria(group.volumeTitle)}
									title={strings.broadcasts.programVolumeMoveUpAria(group.volumeTitle)}
								>
									<ArrowUp class="h-3 w-3" />
								</button>
								<button
									type="button"
									class="grid h-4 w-5 place-items-center rounded text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
									disabled={reordering || !canMoveVolume(groupIndex, 1)}
									onclick={() => moveVolume(groupIndex, 1)}
									aria-label={strings.broadcasts.programVolumeMoveDownAria(group.volumeTitle)}
									title={strings.broadcasts.programVolumeMoveDownAria(group.volumeTitle)}
								>
									<ArrowDown class="h-3 w-3" />
								</button>
							</div>
						{/if}
					</div>
					<ol class="space-y-1 px-2 py-2" aria-label={strings.broadcasts.pageProgramListAria}>
						{#each group.rows as row (row.item.id || `${row.item.position}-${row.index}`)}
							{@const item = row.item}
							{@const isCurrent = item.id === activeItemId}
							{@const itemProgress = progress.byItemId.get(item.id)}
							{@const heard = itemProgress?.heard ?? false}
							{@const percent = itemProgress?.percent ?? 0}
							{@const canRemove = canEdit && Boolean(onRemove) && !isCurrent && !heard}
							{@const isSwitching = switchingItemId === item.id}
							{@const chapterReorderable = isItemReorderable(item)}
							<li
								data-program-item-id={item.id}
								class="flex items-stretch gap-1"
								ondragover={(event) => overChapter(event, item)}
								ondrop={(event) => dropChapter(event, item)}
							>
								{#if canReorderProgram}
									{#if chapterReorderable}
										<button
											type="button"
											draggable="true"
											class="flex w-4 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted-foreground/60 transition select-none hover:bg-muted hover:text-foreground active:cursor-grabbing disabled:opacity-30"
											disabled={reordering}
											aria-label={strings.broadcasts.programChapterDragAria(item.title)}
											title={strings.broadcasts.programChapterDragAria(item.title)}
											onpointerdown={(event) => startChapterPointerDrag(event, item)}
											ondragstart={(event) => startChapterDrag(event, item)}
											ondragend={clearDragState}
										>
											<GripVertical class="size-4" />
										</button>
									{:else}
										<span class="w-4 shrink-0" aria-hidden="true"></span>
									{/if}
								{/if}
								<button
									type="button"
									class={cn(
										'relative flex min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-xl border px-2 py-2 text-left transition',
										isCurrent
											? 'border-warning-400/40 bg-warning-400/10'
											: heard
												? 'border-border/40 bg-background/60'
												: 'border-dashed border-border/50 bg-muted/15 text-muted-foreground/80',
										!isCurrent && canSwitch && 'hover:border-border hover:bg-muted/40',
										dragOverItemId === item.id && 'ring-2 ring-primary/60'
									)}
									style={!heard
										? 'background-image: repeating-linear-gradient(135deg, transparent 0 8px, color-mix(in oklab, var(--color-foreground) 4%, transparent) 8px 9px)'
										: undefined}
									disabled={!canSwitch || isCurrent || switchingItemId !== null}
									aria-current={isCurrent ? 'true' : undefined}
									aria-label={itemAria(item, isCurrent, heard)}
									onclick={() => void handleSwitch(item.id)}
								>
									<BroadcastProgressRing {percent} {heard} />
									<span class="min-w-0 flex-1">
										<span class="flex min-w-0 items-baseline gap-1">
											<span
												class="w-4 shrink-0 text-[10px] text-muted-foreground tabular-nums"
												aria-hidden="true">{row.index + 1}</span
											>
											<span class="min-w-0 flex-1 truncate text-xs font-semibold" title={item.title}
												>{item.title}</span
											>
										</span>
										<span class="mt-0.5 block text-[9.5px] text-muted-foreground tabular-nums">
											{formatDuration(item.durationSeconds)}
										</span>
									</span>
									{#if isCurrent}
										<span
											class="shrink-0 rounded-full bg-warning-400/15 px-1.5 py-0.5 text-[8px] font-semibold tracking-wide text-warning-300 uppercase"
											>{currentBadge}</span
										>
									{:else if !heard}
										<span class="shrink-0 text-[9px] text-muted-foreground">
											{strings.broadcasts.programNotAired}
										</span>
									{/if}
									{#if !isCurrent}
										{#if isSwitching}
											<Loader2 class="size-3.5 shrink-0 animate-spin text-muted-foreground" />
										{:else if canSwitch && !canReorderProgram}
											<ChevronRight class="size-3.5 shrink-0 text-muted-foreground" />
										{/if}
									{/if}
								</button>
								{#if canReorderProgram && chapterReorderable}
									<div class="flex w-5 shrink-0 flex-col justify-center gap-0.5">
										<button
											type="button"
											class="grid h-4 w-5 place-items-center rounded text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
											disabled={reordering || !canMoveChapter(item.id, -1)}
											onclick={() => moveChapter(item.id, -1)}
											aria-label={strings.broadcasts.programMoveUpAria(item.title)}
											title={strings.broadcasts.programMoveUpAria(item.title)}
										>
											<ArrowUp class="h-3 w-3" />
										</button>
										<button
											type="button"
											class="grid h-4 w-5 place-items-center rounded text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
											disabled={reordering || !canMoveChapter(item.id, 1)}
											onclick={() => moveChapter(item.id, 1)}
											aria-label={strings.broadcasts.programMoveDownAria(item.title)}
											title={strings.broadcasts.programMoveDownAria(item.title)}
										>
											<ArrowDown class="h-3 w-3" />
										</button>
									</div>
								{/if}
								{#if canRemove}
									<button
										type="button"
										class="grid w-7 shrink-0 place-items-center rounded-lg border border-border/40 bg-background/50 text-muted-foreground transition hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive disabled:cursor-wait disabled:opacity-50"
										disabled={removingItemId !== null || adding}
										aria-label={strings.broadcasts.programRemoveAria(item.title)}
										title={strings.broadcasts.programRemoveAria(item.title)}
										onclick={() => void handleRemove(item)}
									>
										{#if removingItemId === item.id}
											<Loader2 class="size-3 animate-spin" />
										{:else}
											<X class="size-3.5" />
										{/if}
									</button>
								{/if}
							</li>
						{/each}
					</ol>
				</div>
			{/each}
		</div>
	{/if}
	<span class="sr-only" aria-live="polite">{announcement}</span>
</section>

{#if canEditProgram}
	<BroadcastChapterPickerDialog
		bind:open={dialogOpen}
		{library}
		remaining={remainingSlots}
		mode="edit"
		initialSelectedIds={ordered.map((item) => item.chapterId)}
		disabledChapterIds={lockedChapterIds}
		{chapterProgressById}
		{currentChapterId}
		onAdd={handleApplySelection}
	/>
{/if}
