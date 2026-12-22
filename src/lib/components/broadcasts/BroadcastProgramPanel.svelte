<script lang="ts">
	import { ChevronRight, ImageOff, ListMusic, Loader2, Plus, X } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import { sortBroadcastPlaylist, type BroadcastPlaylistItem } from '$lib/broadcasts/domain';
	import type { BroadcastProgramListenProgress } from '$lib/broadcasts/listen-progress';
	import { MAX_BROADCAST_ITEMS } from '$lib/broadcasts/playlist';
	import { strings } from '$lib/constants/strings';
	import { formatDuration } from '$lib/utils/time';
	import { cn } from '$lib/utils';
	import { pluralRu } from '$lib/utils/plural';
	import type { PickerBook } from './chapter-picker-search';
	import BroadcastChapterPickerDialog from './BroadcastChapterPickerDialog.svelte';
	import BroadcastProgressRing from './BroadcastProgressRing.svelte';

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
		onRemove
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
		const groups = new SvelteMap<
			string,
			{
				key: string;
				bookTitle: string;
				volumeTitle: string;
				coverUrl: string | null | undefined;
				volumeDurationSeconds: number | undefined;
				rows: Array<{ item: BroadcastPlaylistItem; index: number }>;
			}
		>();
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
			{#each volumeGroups as group (group.key)}
				<div class="overflow-hidden rounded-xl border border-border/60 bg-background/45">
					<div class="flex items-center gap-2.5 bg-muted/30 px-2.5 py-2">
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
							<li class="flex items-stretch gap-1">
								<button
									type="button"
									class={cn(
										'relative flex min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-xl border px-2 py-2 text-left transition',
										isCurrent
											? 'border-amber-400/40 bg-amber-400/10'
											: heard
												? 'border-border/40 bg-background/60'
												: 'border-dashed border-border/50 bg-muted/15 text-muted-foreground/80',
										!isCurrent && canSwitch && 'hover:border-border hover:bg-muted/40'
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
											class="shrink-0 rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[8px] font-semibold tracking-wide text-amber-300 uppercase"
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
										{:else if canSwitch}
											<ChevronRight class="size-3.5 shrink-0 text-muted-foreground" />
										{/if}
									{/if}
									<span
										class="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-muted/60"
										aria-hidden="true"
									>
										{#if heard}
											<span
												class="block h-full rounded-r-full bg-amber-400"
												style={`width: ${Math.max(0, Math.min(100, percent))}%`}
											></span>
										{/if}
									</span>
								</button>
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
