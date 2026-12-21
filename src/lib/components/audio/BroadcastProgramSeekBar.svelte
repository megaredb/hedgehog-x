<script lang="ts">
	import {
		findBroadcastProgramBarRun,
		getBroadcastProgramBarRuns,
		type BroadcastProgramBar,
		type BroadcastProgramBarRun
	} from '$lib/broadcasts/program-bar';
	import { strings } from '$lib/constants/strings';
	import { cn } from '$lib/utils';
	import { formatDuration } from '$lib/utils/time';

	interface Props {
		bar: BroadcastProgramBar;
		programTime: number;
		compact?: boolean;
		class?: string;
		onSeek?: (programSeconds: number) => void;
	}

	let { bar, programTime, compact = false, class: className = '', onSeek }: Props = $props();

	const SEGMENT_COLORS = [
		'#f59e0b',
		'#22d3ee',
		'#a78bfa',
		'#f472b6',
		'#4ade80',
		'#fb7185',
		'#60a5fa',
		'#facc15'
	];

	let draftProgramTime = $state<number | null>(null);
	const duration = $derived(Math.max(0, bar.programDurationSeconds));
	const safeProgramTime = $derived(
		Math.max(0, Math.min(Number.isFinite(programTime) ? programTime : 0, duration))
	);
	const displayedTime = $derived(
		draftProgramTime === null ? safeProgramTime : Math.max(0, Math.min(draftProgramTime, duration))
	);
	const runs = $derived(getBroadcastProgramBarRuns(bar));
	const activeRun = $derived(findBroadcastProgramBarRun(runs, displayedTime));
	const cursorPercent = $derived(duration > 0 ? (displayedTime / duration) * 100 : 0);
	const interactive = $derived(bar.canSeek && Boolean(onSeek) && duration > 0);
	const barKey = $derived(`${bar.broadcastId}:${bar.mode}:${duration}`);
	let lastBarKey = '';

	$effect(() => {
		if (barKey !== lastBarKey) {
			lastBarKey = barKey;
			draftProgramTime = null;
		}
	});

	function colorForRun(run: BroadcastProgramBarRun): string {
		if (run.kind === 'gap') {
			return 'repeating-linear-gradient(135deg, #52525b 0 4px, #27272a 4px 8px)';
		}
		const index =
			((run.itemIndex % SEGMENT_COLORS.length) + SEGMENT_COLORS.length) % SEGMENT_COLORS.length;
		return SEGMENT_COLORS[index];
	}

	function rateLabel(rate: number): string {
		return `${String(Math.round(rate * 100) / 100).replace('.', ',')}×`;
	}

	function runTitle(run: BroadcastProgramBarRun): string {
		if (run.kind === 'gap') return strings.broadcasts.programBarGapTitle;
		const durationLabel = formatDuration(run.programEndSeconds - run.programStartSeconds);
		return run.playbackRate !== 1
			? `${run.title} · ${durationLabel} · ${rateLabel(run.playbackRate)}`
			: `${run.title} · ${durationLabel}`;
	}
</script>

<div
	class={cn(
		'relative w-full touch-none rounded-full select-none focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary/70',
		className
	)}
	role="group"
	aria-label={strings.broadcasts.programBarAria}
>
	<div
		class={cn(
			'flex w-full gap-[2px] overflow-hidden rounded-full bg-muted',
			compact ? 'h-3' : 'h-7'
		)}
	>
		{#each runs as run (run.id)}
			{@const isGap = run.kind === 'gap'}
			{@const isActive = activeRun?.id === run.id}
			{@const isPassed = run.programEndSeconds <= displayedTime + 0.001}
			<div
				class={cn(
					'relative flex min-w-[2px] items-center overflow-hidden',
					compact ? 'px-0' : 'px-1',
					isActive && 'z-[2] ring-2 ring-foreground ring-inset',
					isPassed && !isActive && 'brightness-[.68] saturate-[.55]'
				)}
				style={`flex: ${Math.max(0.0001, run.programEndSeconds - run.programStartSeconds)} 1 0; background: ${colorForRun(run)};`}
				title={runTitle(run)}
			>
				{#if !compact}
					{#if isGap}
						<span class="truncate px-1 text-[8px] font-medium text-muted-foreground"
							>{strings.broadcasts.programBarGapTitle}</span
						>
					{:else}
						<span class="truncate text-[9px] font-bold text-black/75"
							>{run.title}{run.playbackRate !== 1 ? ` · ${rateLabel(run.playbackRate)}` : ''}</span
						>
					{/if}
				{:else if !isGap && run.playbackRate !== 1}
					<span class="pointer-events-none absolute right-0.5 text-[7px] font-bold text-black/75"
						>{rateLabel(run.playbackRate)}</span
					>
				{/if}
			</div>
		{/each}
	</div>
	{#if duration > 0}
		<span
			class="pointer-events-none absolute top-0 bottom-0 z-[3] w-0.5 -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_2px_rgba(0,0,0,0.4)]"
			style="left: {cursorPercent}%"
		></span>
	{/if}
	<span class="sr-only">{formatDuration(displayedTime)} / {formatDuration(duration)}</span>
	{#if interactive}
		<input
			type="range"
			class="absolute inset-0 z-[4] h-full w-full cursor-grab opacity-0 active:cursor-grabbing"
			min="0"
			max={Math.max(1, Math.floor(duration))}
			step="1"
			value={Math.floor(displayedTime)}
			aria-label={strings.broadcasts.programBarAria}
			aria-valuetext={`${formatDuration(displayedTime)} / ${formatDuration(duration)}`}
			oninput={(event) => (draftProgramTime = Number(event.currentTarget.value))}
			onchange={(event) => {
				const next = Number(event.currentTarget.value);
				draftProgramTime = null;
				onSeek?.(next);
			}}
		/>
	{/if}
</div>
