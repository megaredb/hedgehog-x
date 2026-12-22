<script lang="ts">
	import { Check, ChevronRight, ImageOff, ListMusic, Loader2, Plus, X } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import {
		getBroadcastPlayedItemIds,
		sortBroadcastPlaylist,
		type BroadcastPlaylistItem,
		type BroadcastTimelineSegment
	} from '$lib/broadcasts/domain';
	import { MAX_BROADCAST_ITEMS } from '$lib/broadcasts/playlist';
	import { strings } from '$lib/constants/strings';
	import { formatDuration } from '$lib/utils/time';
	import { cn } from '$lib/utils';
	import { pluralRu } from '$lib/utils/plural';
	import type { PickerBook } from './chapter-picker-search';
	import BroadcastChapterPickerDialog from './BroadcastChapterPickerDialog.svelte';

	interface Props {
		items: BroadcastPlaylistItem[];
		currentItemId: string | null;
		programDurationSeconds: number;
		kind: string;
		segments?: BroadcastTimelineSegment[];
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
		programDurationSeconds,
		kind,
		segments = [],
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
	const playedItemIds = $derived.by(() => {
		return getBroadcastPlayedItemIds(segments);
	});
	const playedCount = $derived(ordered.filter((item) => playedItemIds.has(item.id)).length);
	const remainingSlots = $derived(Math.max(0, MAX_BROADCAST_ITEMS - ordered.length));
	const canEditProgram = $derived(
		canEdit && Boolean(onAdd) && library.length > 0 && remainingSlots > 0
	);
	const isPastBroadcast = $derived(kind === 'published' || kind === 'ended');
	const canShowProgress = $derived(kind !== 'scheduled' && ordered.length > 0);
	const totalDuration = $derived.by(() => {
		if (Number.isFinite(programDurationSeconds) && programDurationSeconds > 0) {
			return programDurationSeconds;
		}
		return ordered.reduce(
			(sum, item) =>
				sum +
				(Number.isFinite(item.durationSeconds) && item.durationSeconds > 0
					? item.durationSeconds
					: 0),
			0
		);
	});
	const currentBadge = $derived(
		kind === 'live'
			? strings.broadcasts.pageProgramBadgeLive
			: kind === 'published'
				? strings.broadcasts.pageProgramBadgeReplay
				: kind === 'scheduled'
					? strings.broadcasts.pageProgramBadgeScheduled
					: strings.broadcasts.pageProgramBadgeFinished
	);

	function itemAria(item: BroadcastPlaylistItem, isCurrent: boolean, isPlayed: boolean): string {
		if (isCurrent) return currentBadge;
		if (canSwitch) {
			return `${isPlayed ? 'Прослушано. ' : ''}${strings.broadcasts.pageProgramSwitchAria(item.title)}`;
		}
		return isPlayed ? `Прослушано: ${item.title}` : item.title;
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

	async function handleAdd(chapterIds: string[]) {
		if (!onAdd || adding || chapterIds.length === 0) return;
		adding = true;
		actionError = '';
		try {
			const ok = await onAdd(chapterIds);
			if (ok === false) {
				actionError = strings.broadcasts.programAddError;
				return;
			}
			const count = chapterIds.length;
			announcement = strings.broadcasts.programAddedMany(
				`${count} ${pluralRu(count, ...strings.broadcasts.programChapterAccForms)}`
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
	class="rounded-xl border border-border/50 bg-muted/20 p-3"
	aria-labelledby="broadcast-program-heading"
>
	<div class="flex items-start justify-between gap-2">
		<div class="min-w-0">
			<h3 id="broadcast-program-heading" class="flex items-center gap-1.5 text-xs font-bold">
				<ListMusic class="h-3.5 w-3.5 text-muted-foreground" />
				{strings.broadcasts.pageProgramHeading}
			</h3>
			<p class="mt-1 text-[10px] text-muted-foreground">
				{strings.broadcasts.programTotalDuration(formatDuration(totalDuration))}
			</p>
		</div>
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
	{#if canShowProgress}
		<div class="mt-2">
			<div class="flex items-baseline justify-between gap-2 text-[10px]">
				<span class="font-semibold text-foreground">
					{strings.broadcasts.programPlayedCount(playedCount, ordered.length)}
				</span>
				<span class="text-muted-foreground">
					{strings.broadcasts.programAheadCount(Math.max(0, ordered.length - playedCount - 1))}
				</span>
			</div>
			<div class="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
				<div
					class="h-full rounded-full bg-foreground transition-[width] duration-200"
					style={`width: ${ordered.length > 0 ? (playedCount / ordered.length) * 100 : 0}%`}
				></div>
			</div>
		</div>
	{/if}
	{#if canSwitch && ordered.length > 0}
		<p class="mt-1.5 text-[10px] text-muted-foreground">
			{strings.broadcasts.pageProgramSwitchHint}
		</p>
	{/if}
	{#if actionError}
		<p
			class="mt-2 rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive"
			role="alert"
		>
			{actionError}
		</p>
	{/if}
	{#if ordered.length === 0}
		<p class="mt-2 text-[11px] text-muted-foreground">
			{strings.broadcasts.pageProgramEmpty}
		</p>
	{:else}
		<ol class="mt-2 space-y-1.5" aria-label={strings.broadcasts.pageProgramListAria}>
			{#each ordered as item, index (item.id || `${item.position}-${index}`)}
				{@const isCurrent = item.id === activeItemId}
				{@const isPlayed = playedItemIds.has(item.id) && !isCurrent}
				{@const canRemove =
					canEdit && Boolean(onRemove) && !isCurrent && !playedItemIds.has(item.id)}
				{@const isSwitching = switchingItemId === item.id}
				<li class="flex items-stretch gap-1">
					<button
						type="button"
						class={cn(
							'flex min-w-0 flex-1 items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition',
							isCurrent ? 'border-primary/60 bg-primary/10' : 'border-border/40 bg-background/50',
							!isCurrent && canSwitch && 'hover:border-border hover:bg-muted/40',
							isPlayed && 'opacity-60 hover:opacity-100'
						)}
						disabled={!canSwitch || isCurrent || switchingItemId !== null}
						aria-current={isCurrent ? 'true' : undefined}
						aria-label={itemAria(item, isCurrent, isPlayed)}
						onclick={() => void handleSwitch(item.id)}
					>
						<span
							class={cn(
								'flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold',
								isCurrent ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
							)}
							aria-hidden="true"
							>{#if isPlayed}<Check class="size-3" />{:else}{index + 1}{/if}</span
						>
						{#if item.volumeCoverUrl}
							<span
								class="relative mt-0.5 h-11 w-8 shrink-0 overflow-hidden rounded-md border border-border/50 bg-muted"
							>
								<img
									src={item.volumeCoverUrl}
									alt={item.volumeTitle}
									class="h-full w-full object-cover"
									loading="lazy"
								/>
							</span>
						{:else}
							<span
								class="mt-0.5 flex h-11 w-8 shrink-0 items-center justify-center rounded-md border border-border/50 bg-muted"
							>
								<ImageOff class="h-3.5 w-3.5 text-muted-foreground/50" />
							</span>
						{/if}
						<span class="min-w-0 flex-1">
							<span class="flex min-w-0 items-baseline gap-1.5">
								<span class="min-w-0 flex-1 truncate text-xs font-semibold" title={item.title}
									>{item.title}</span
								>
								<span class="shrink-0 text-[10px] font-semibold text-foreground/90 tabular-nums"
									>{formatDuration(item.durationSeconds)}</span
								>
							</span>
							<span
								class="mt-0.5 flex min-w-0 items-center gap-1.5 text-[10px] text-muted-foreground"
							>
								<span class="min-w-0 truncate"
									>{[item.bookTitle, item.volumeTitle].filter(Boolean).join(' · ')}</span
								>
								{#if item.volumeDurationSeconds && item.volumeDurationSeconds > 0}
									<span class="shrink-0 text-[9px] text-muted-foreground/70">
										{strings.broadcasts.programVolumeTotal(
											formatDuration(item.volumeDurationSeconds)
										)}
									</span>
								{/if}
								{#if isCurrent}
									<span
										class="ml-auto shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[8px] font-semibold tracking-wide text-primary uppercase"
										>{currentBadge}</span
									>
								{:else if isPastBroadcast && !isPlayed}
									<span class="ml-auto shrink-0 text-[9px] text-muted-foreground"
										>{strings.broadcasts.programNotAired}</span
									>
								{/if}
							</span>
						</span>
						{#if !isCurrent}
							{#if isSwitching}
								<Loader2 class="size-3.5 shrink-0 animate-spin text-muted-foreground" />
							{:else if canSwitch}
								<ChevronRight class="size-3.5 shrink-0 text-muted-foreground" />
							{/if}
						{/if}
					</button>
					{#if canRemove}
						<button
							type="button"
							class="grid w-7 shrink-0 place-items-center rounded-lg border border-border/40 bg-background/50 text-muted-foreground transition hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive disabled:cursor-wait disabled:opacity-50"
							disabled={removingItemId !== null}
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
	{/if}
	<span class="sr-only" aria-live="polite">{announcement}</span>
</section>

{#if canEdit && library.length > 0}
	<BroadcastChapterPickerDialog
		bind:open={dialogOpen}
		{library}
		remaining={remainingSlots}
		onAdd={handleAdd}
	/>
{/if}
