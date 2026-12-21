<script lang="ts">
	import { ListMusic, Play } from '@lucide/svelte';
	import { sortBroadcastPlaylist, type BroadcastPlaylistItem } from '$lib/broadcasts/domain';
	import { strings } from '$lib/constants/strings';
	import { formatDuration } from '$lib/utils/time';

	interface Props {
		items: BroadcastPlaylistItem[];
		currentItemId: string | null;
		programDurationSeconds: number;
		kind: string;
		canSwitch?: boolean;
		programTime?: number;
		onSwitch?: (itemId: string) => boolean | void | Promise<boolean | void>;
		onSeekProgramTime?: (programSeconds: number) => void;
	}

	let {
		items,
		currentItemId,
		programDurationSeconds,
		kind,
		canSwitch = false,
		programTime = 0,
		onSwitch,
		onSeekProgramTime
	}: Props = $props();

	let switchingItemId = $state<string | null>(null);
	let switchError = $state('');
	let replaySeekDraft = $state<number | null>(null);

	const ordered = $derived(sortBroadcastPlaylist(items));
	const activeItemId = $derived(currentItemId ?? ordered[0]?.id ?? null);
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
	const safeProgramTime = $derived(
		Math.max(0, Math.min(Number.isFinite(programTime) ? programTime : 0, totalDuration))
	);
	const displayedProgramTime = $derived(
		replaySeekDraft === null
			? safeProgramTime
			: Math.max(0, Math.min(replaySeekDraft, totalDuration))
	);

	async function handleSwitch(itemId: string) {
		if (!onSwitch || switchingItemId) return;
		switchingItemId = itemId;
		switchError = '';
		try {
			const ok = await onSwitch(itemId);
			if (ok === false) switchError = strings.broadcasts.pageProgramSwitchError;
		} catch {
			switchError = strings.broadcasts.pageProgramSwitchError;
		} finally {
			switchingItemId = null;
		}
	}
</script>

<section
	class="rounded-xl border border-border/50 bg-muted/20 p-3"
	aria-labelledby="broadcast-program-heading"
>
	<div class="flex items-center justify-between gap-2">
		<h3 id="broadcast-program-heading" class="flex items-center gap-1.5 text-xs font-bold">
			<ListMusic class="h-3.5 w-3.5 text-muted-foreground" />
			{strings.broadcasts.pageProgramHeading}
		</h3>
		<span class="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
			{strings.broadcasts.pageProgramCount(ordered.length)}
		</span>
	</div>
	<p class="mt-1 text-[10px] text-muted-foreground">
		{strings.broadcasts.programTotalDuration(formatDuration(totalDuration))}
	</p>
	{#if kind === 'published' && onSeekProgramTime && totalDuration > 0}
		<div class="mt-2">
			<input
				type="range"
				class="h-1.5 w-full cursor-pointer accent-primary"
				min="0"
				max={totalDuration}
				step="1"
				value={Math.floor(displayedProgramTime)}
				aria-label={strings.broadcasts.pageProgramReplaySeekAria}
				oninput={(event) => (replaySeekDraft = Number(event.currentTarget.value))}
				onchange={(event) => {
					const next = Number(event.currentTarget.value);
					replaySeekDraft = null;
					onSeekProgramTime?.(next);
				}}
			/>
			<div class="mt-1 flex justify-between text-[10px] text-muted-foreground tabular-nums">
				<span>{formatDuration(displayedProgramTime)}</span>
				<span>{formatDuration(totalDuration)}</span>
			</div>
		</div>
	{/if}
	{#if canSwitch && ordered.length > 0}
		<p class="mt-1 text-[10px] text-muted-foreground">
			{strings.broadcasts.pageProgramSwitchHint}
		</p>
	{/if}
	{#if switchError}
		<p
			class="mt-2 rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive"
			role="alert"
		>
			{switchError}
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
				<li
					class="flex items-start gap-2 rounded-lg border px-2.5 py-2 transition {isCurrent
						? 'border-primary/60 bg-primary/10'
						: 'border-border/40 bg-background/50'}"
					aria-current={isCurrent ? 'true' : undefined}
				>
					<span
						class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold {isCurrent
							? 'bg-primary text-primary-foreground'
							: 'bg-muted text-muted-foreground'}"
						aria-hidden="true">{index + 1}</span
					>
					<div class="min-w-0 flex-1">
						<div class="flex flex-wrap items-center gap-1.5">
							<p class="min-w-0 flex-1 truncate text-xs font-semibold" title={item.title}>
								{item.title}
							</p>
							{#if isCurrent}
								<span
									class="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold text-primary"
									>{currentBadge}</span
								>
							{/if}
						</div>
						<p class="mt-0.5 truncate text-[10px] text-muted-foreground">
							{[item.bookTitle, item.volumeTitle].filter(Boolean).join(' · ')}
						</p>
						<div class="mt-1.5 flex flex-wrap items-center gap-2">
							<span class="text-[10px] text-muted-foreground"
								>{formatDuration(item.durationSeconds)}</span
							>
							{#if canSwitch && item.id}
								<button
									type="button"
									class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition {isCurrent
										? 'cursor-default bg-muted text-muted-foreground'
										: 'bg-primary text-primary-foreground hover:bg-primary/90'} disabled:cursor-wait disabled:opacity-60"
									disabled={isCurrent || switchingItemId !== null}
									onclick={() => void handleSwitch(item.id)}
									aria-label={isCurrent
										? currentBadge
										: strings.broadcasts.pageProgramSwitchAria(item.title)}
								>
									{#if switchingItemId === item.id}
										{strings.broadcasts.pageProgramSwitchingBtn}
									{:else if isCurrent}
										{strings.broadcasts.pageProgramBadgeLive}
									{:else}
										<Play class="h-3 w-3" />
										{strings.broadcasts.pageProgramSwitchBtn}
									{/if}
								</button>
							{/if}
						</div>
					</div>
				</li>
			{/each}
		</ol>
	{/if}
</section>
