<script lang="ts">
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import type {
		BroadcastPlaylistItem,
		BroadcastProgramListenProgress
	} from '$lib/entities/broadcast';
	import BroadcastProgressRing from '$lib/features/broadcasts/ui/BroadcastProgressRing.svelte';
	import { ReplayBadge } from '$lib/shared/ui/replay-badge';
	import { LiveBadge } from '$lib/shared/ui/live-badge';

	interface Props {
		kind: string;
		listeners: number;
		programItems: BroadcastPlaylistItem[];
		programProgress: BroadcastProgramListenProgress;
		programDurationSeconds: number;
		programElapsedSeconds: number;
	}

	let {
		kind,
		listeners,
		programItems,
		programProgress,
		programDurationSeconds,
		programElapsedSeconds
	}: Props = $props();

	const broadcastDurationSeconds = $derived(
		kind === 'live' ? Math.max(0, programElapsedSeconds) : Math.max(0, programDurationSeconds)
	);
	const durationLabel = $derived(
		kind === 'live'
			? strings.broadcasts.infoDurationLive
			: kind === 'scheduled'
				? strings.broadcasts.infoDurationPlan
				: strings.broadcasts.infoDurationReplay
	);
	const statusLabel = $derived(
		kind === 'scheduled' ? strings.broadcasts.badgeSoonUpper : strings.broadcasts.statusEnded
	);
	const displayProgress = $derived.by(() => {
		if (kind !== 'published' || programDurationSeconds <= programProgress.totalSeconds) {
			return programProgress;
		}
		return {
			...programProgress,
			totalSeconds: programDurationSeconds,
			percent:
				programDurationSeconds > 0
					? Math.max(
							0,
							Math.min(100, (programProgress.listenedSeconds / programDurationSeconds) * 100)
						)
					: 0
		};
	});

	const statusTone = $derived(
		kind === 'live'
			? 'border-red-500/30 bg-red-500/10 text-red-400'
			: kind === 'scheduled'
				? 'border-warning-500/30 bg-warning-500/10 text-warning-300'
				: 'border-violet-400/30 bg-violet-400/10 text-violet-300'
	);
</script>

<section
	class="rounded-2xl border border-border/50 bg-linear-to-b from-card/80 to-card/35 p-4"
	aria-label={strings.broadcasts.tabProgram}
>
	<div class="flex items-center justify-between gap-2">
		{#if kind === 'published'}
			<ReplayBadge />
		{:else if kind === 'live'}
			<LiveBadge />
		{:else}
			<span
				class="inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-bold tracking-widest {statusTone}"
			>
				<span class="h-1.5 w-1.5 rounded-full bg-current"></span>
				{statusLabel}
			</span>
		{/if}
		{#if kind === 'published'}
			<span class="flex items-center gap-1.5 text-[10px] text-muted-foreground">
				{#if programItems.length > 0 && programItems.length <= 12}
					<span class="inline-flex items-center gap-0.5" aria-hidden="true">
						{#each programItems as item (item.id)}
							{@const itemProgress = programProgress.byItemId.get(item.id)}
							<span
								class="h-1.5 w-1.5 rounded-full {itemProgress?.heard
									? 'bg-success-400'
									: 'border border-muted-foreground/40'}"
							></span>
						{/each}
					</span>
				{/if}
				<span
					>{strings.broadcasts.infoHeardChapters(
						programProgress.startedCount,
						programItems.length
					)}</span
				>
			</span>
		{:else if kind === 'live'}
			<span class="text-[10px] text-muted-foreground"
				>{strings.broadcasts.listeningNowLabel} · {listeners}</span
			>
		{:else if kind === 'scheduled'}
			<span class="text-[10px] text-muted-foreground"
				>{strings.broadcasts.listenersOnPage(listeners)}</span
			>
		{/if}
	</div>
	<div class="mt-3 flex items-stretch gap-3">
		<div class="min-w-0 flex-1">
			<p class="text-[9px] font-bold tracking-widest text-muted-foreground uppercase">
				{strings.broadcasts.infoTotalDuration}
			</p>
			<div class="mt-1.5">
				<p class="text-[24px] leading-none font-extrabold tracking-tight tabular-nums">
					{formatDuration(broadcastDurationSeconds)}
				</p>
				<p class="mt-1 text-[10px] text-muted-foreground">{durationLabel}</p>
			</div>
		</div>
		<div class="flex min-w-0 flex-1 items-start gap-2 border-l border-border/50 pl-3">
			<BroadcastProgressRing
				percent={displayProgress.percent}
				size="sm"
				heard={programProgress.listenedSeconds > 0}
			/>
			<div class="min-w-0">
				<p class="text-[9px] font-bold tracking-widest text-muted-foreground uppercase">
					{strings.broadcasts.infoListenedHeading}
				</p>
				<p class="mt-0.5 text-[13px] leading-tight font-bold tabular-nums">
					{formatDuration(programProgress.listenedSeconds)}
					<span class="block text-[11px] font-normal text-muted-foreground">
						из {formatDuration(displayProgress.totalSeconds)}</span
					>
				</p>
			</div>
		</div>
	</div>
</section>
