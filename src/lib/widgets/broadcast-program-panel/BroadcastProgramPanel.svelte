<script lang="ts">
	import { ListMusic, Loader2, Plus } from '@lucide/svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { Button } from '$lib/shared/ui/button';
	import { sortBroadcastPlaylist, type BroadcastPlaylistItem } from '$lib/entities/broadcast';
	import type { BroadcastProgramListenProgress } from '$lib/entities/broadcast';
	import { MAX_BROADCAST_ITEMS } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { COMPACT_VIEWPORT_QUERY } from '$lib/shared/lib/device';
	import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';
	import BroadcastChapterPickerDialog from '$lib/features/broadcasts/ui/BroadcastChapterPickerDialog.svelte';
	import BroadcastProgramVolume from '$lib/features/broadcasts/ui/program-parts/BroadcastProgramVolume.svelte';
	import { groupProgramByVolume } from '$lib/features/broadcasts/ui/program-parts/program-panel-groups';
	import { createProgramReorder } from '$lib/features/broadcasts/ui/program-parts/program-reorder.svelte';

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
		onEditProgram?: () => void;
		hideHeading?: boolean;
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
		onReorder,
		onEditProgram,
		hideHeading = false
	}: Props = $props();

	let switchingItemId = $state<string | null>(null);
	let adding = $state(false);
	let removingItemId = $state<string | null>(null);
	let dialogOpen = $state(false);
	let actionError = $state('');
	let announcement = $state('');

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
	const volumeGroups = $derived(groupProgramByVolume(ordered));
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

	const reorder = createProgramReorder(() => ({
		volumeGroups,
		activeItemId,
		progress,
		canReorder: canReorderProgram,
		onReorder,
		onError: (message) => (actionError = message),
		onAnnounce: (message) => (announcement = message)
	}));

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
</script>

<section
	class="overflow-hidden rounded-2xl border border-border/50 bg-muted/10"
	aria-labelledby="broadcast-program-heading"
>
	<div class="flex min-h-11 items-center justify-between gap-2 px-3 py-1.5">
		<h3
			id="broadcast-program-heading"
			class={hideHeading ? 'sr-only' : 'flex items-center gap-1.5 text-xs font-bold'}
		>
			<ListMusic class="h-3.5 w-3.5 text-muted-foreground" />
			{strings.broadcasts.pageProgramHeading}
		</h3>
		{#if canEditProgram}
			<Button
				variant="outline"
				size="sm"
				class="h-7 shrink-0 gap-1 px-2 text-[10px]"
				disabled={adding}
				onclick={() => {
					if (onEditProgram && window.matchMedia(COMPACT_VIEWPORT_QUERY).matches) onEditProgram();
					else dialogOpen = true;
				}}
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
				<BroadcastProgramVolume
					{group}
					{groupIndex}
					{activeItemId}
					{currentBadge}
					{progress}
					{canSwitch}
					{canEdit}
					canReorder={canReorderProgram}
					{reorder}
					{switchingItemId}
					{removingItemId}
					{adding}
					onSwitch={(itemId) => void handleSwitch(itemId)}
					onRemove={onRemove ? (item) => void handleRemove(item) : undefined}
				/>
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
