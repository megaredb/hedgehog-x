<script lang="ts">
	import { ChevronRight, GripVertical, Loader2, X } from '@lucide/svelte';
	import { cn, formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import type {
		BroadcastPlaylistItem,
		BroadcastProgramListenProgress
	} from '$lib/entities/broadcast';
	import BroadcastProgressRing from '$lib/features/broadcasts/ui/BroadcastProgressRing.svelte';
	import BroadcastProgramMoveButton from './BroadcastProgramMoveButton.svelte';
	import type { ProgramReorder } from './program-reorder.svelte';

	interface Props {
		row: { item: BroadcastPlaylistItem; index: number };
		activeItemId: string | null;
		currentBadge: string;
		progress: BroadcastProgramListenProgress;
		canSwitch: boolean;
		canEdit: boolean;
		canReorder: boolean;
		reorder: ProgramReorder;
		switchingItemId: string | null;
		removingItemId: string | null;
		adding: boolean;
		onSwitch: (itemId: string) => void;
		onRemove?: (item: BroadcastPlaylistItem) => void;
	}

	let {
		row,
		activeItemId,
		currentBadge,
		progress,
		canSwitch,
		canEdit,
		canReorder,
		reorder,
		switchingItemId,
		removingItemId,
		adding,
		onSwitch,
		onRemove
	}: Props = $props();

	const item = $derived(row.item);
	const isCurrent = $derived(item.id === activeItemId);
	const itemProgress = $derived(progress.byItemId.get(item.id));
	const heard = $derived(itemProgress?.heard ?? false);
	const percent = $derived(itemProgress?.percent ?? 0);
	const canRemove = $derived(canEdit && Boolean(onRemove) && !isCurrent && !heard);
	const isSwitching = $derived(switchingItemId === item.id);
	const chapterReorderable = $derived(reorder.isItemReorderable(item));

	function itemAria(isCurrentItem: boolean, heardItem: boolean): string {
		if (isCurrentItem) return currentBadge;
		if (canSwitch) {
			return `${heardItem ? 'Прослушано. ' : ''}${strings.broadcasts.pageProgramSwitchAria(item.title)}`;
		}
		return heardItem ? `Прослушано: ${item.title}` : item.title;
	}
</script>

<li
	data-program-item-id={item.id}
	class="flex items-stretch gap-1"
	ondragover={(event) => reorder.overChapter(event, item)}
	ondrop={(event) => reorder.dropChapter(event, item)}
>
	{#if canReorder}
		{#if chapterReorderable}
			<button
				type="button"
				draggable="true"
				class="flex w-4 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted-foreground/60 transition select-none hover:bg-muted hover:text-foreground active:cursor-grabbing disabled:opacity-30"
				disabled={reorder.reordering}
				aria-label={strings.broadcasts.programChapterDragAria(item.title)}
				title={strings.broadcasts.programChapterDragAria(item.title)}
				onpointerdown={(event) => reorder.startChapterPointerDrag(event, item)}
				ondragstart={(event) => reorder.startChapterDrag(event, item)}
				ondragend={reorder.clearDragState}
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
			reorder.dragOverItemId === item.id && 'ring-2 ring-primary/60'
		)}
		style={!heard
			? 'background-image: repeating-linear-gradient(135deg, transparent 0 8px, color-mix(in oklab, var(--color-foreground) 4%, transparent) 8px 9px)'
			: undefined}
		disabled={!canSwitch || isCurrent || switchingItemId !== null}
		aria-current={isCurrent ? 'true' : undefined}
		aria-label={itemAria(isCurrent, heard)}
		onclick={() => onSwitch(item.id)}
	>
		<BroadcastProgressRing {percent} {heard} />
		<span class="min-w-0 flex-1">
			<span class="flex min-w-0 items-baseline gap-1">
				<span class="w-4 shrink-0 text-[10px] text-muted-foreground tabular-nums" aria-hidden="true"
					>{row.index + 1}</span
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
			{:else if canSwitch && !canReorder}
				<ChevronRight class="size-3.5 shrink-0 text-muted-foreground" />
			{/if}
		{/if}
	</button>
	{#if canReorder && chapterReorderable}
		<div class="flex w-5 shrink-0 flex-col justify-center gap-0.5">
			<BroadcastProgramMoveButton
				direction="up"
				label={strings.broadcasts.programMoveUpAria(item.title)}
				disabled={reorder.reordering || !reorder.canMoveChapter(item.id, -1)}
				onclick={() => reorder.moveChapter(item.id, -1)}
			/>
			<BroadcastProgramMoveButton
				direction="down"
				label={strings.broadcasts.programMoveDownAria(item.title)}
				disabled={reorder.reordering || !reorder.canMoveChapter(item.id, 1)}
				onclick={() => reorder.moveChapter(item.id, 1)}
			/>
		</div>
	{/if}
	{#if canRemove}
		<button
			type="button"
			class="grid w-7 shrink-0 place-items-center rounded-lg border border-border/40 bg-background/50 text-muted-foreground transition hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive disabled:cursor-wait disabled:opacity-50"
			disabled={removingItemId !== null || adding}
			aria-label={strings.broadcasts.programRemoveAria(item.title)}
			title={strings.broadcasts.programRemoveAria(item.title)}
			onclick={() => onRemove?.(item)}
		>
			{#if removingItemId === item.id}
				<Loader2 class="size-3 animate-spin" />
			{:else}
				<X class="size-3.5" />
			{/if}
		</button>
	{/if}
</li>
