<script lang="ts">
	import {
		broadcastProgramBarBadge,
		broadcastProgramBarLocalTime,
		findBroadcastProgramBarRun,
		getBroadcastProgramBarRuns,
		type BroadcastProgramBar
	} from '$lib/broadcasts/program-bar';
	import { strings } from '$lib/constants/strings';
	import { cn } from '$lib/utils';
	import { formatDuration } from '$lib/utils/time';

	interface Props {
		bar: BroadcastProgramBar;
		programTime: number;
		class?: string;
		onSeek?: (programSeconds: number) => void;
	}

	let { bar, programTime, class: className = '', onSeek }: Props = $props();

	let draftProgramTime = $state<number | null>(null);
	let hoverTime = $state<number | null>(null);
	let hoverPointerX = $state(0);
	let barWidth = $state(0);
	let tooltipWidth = $state(0);
	let dragging = $state(false);
	let rootEl = $state<HTMLDivElement | null>(null);
	let tooltipEl = $state<HTMLDivElement | null>(null);

	let lastBarKey = '';

	const duration = $derived(Math.max(0, bar.programDurationSeconds));
	const safeProgramTime = $derived(
		Math.max(0, Math.min(Number.isFinite(programTime) ? programTime : 0, duration))
	);
	const displayedTime = $derived(
		draftProgramTime === null ? safeProgramTime : Math.max(0, Math.min(draftProgramTime, duration))
	);
	const runs = $derived(getBroadcastProgramBarRuns(bar));
	const cursorPercent = $derived(duration > 0 ? (displayedTime / duration) * 100 : 0);
	const interactive = $derived(bar.canSeek && Boolean(onSeek) && duration > 0);
	const barKey = $derived(`${bar.broadcastId}:${bar.mode}:${duration}`);

	const hoverRun = $derived(
		hoverTime === null ? null : findBroadcastProgramBarRun(runs, hoverTime)
	);
	const hoverProgramTime = $derived(
		hoverTime === null ? 0 : Math.max(0, Math.min(hoverTime, duration))
	);
	const tooltipData = $derived.by(() => {
		const run = hoverRun;
		if (!run) return null;
		if (run.kind === 'gap') {
			return {
				badge: 'Пауза',
				localTime: null,
				gapDuration: Math.max(0, run.programEndSeconds - run.programStartSeconds),
				rate: null
			};
		}
		return {
			badge: broadcastProgramBarBadge(run.title),
			localTime: broadcastProgramBarLocalTime(run, hoverProgramTime),
			gapDuration: null,
			rate: Math.abs(run.playbackRate - 1) > 0.001 ? run.playbackRate : null
		};
	});
	const tooltipLeft = $derived.by(() => {
		if (tooltipWidth <= 0 || barWidth <= 0) return hoverPointerX;
		const gutter = Math.min(4, Math.max(0, (barWidth - tooltipWidth) / 2));
		const max = Math.max(gutter, barWidth - tooltipWidth - gutter);
		return Math.min(max, Math.max(gutter, hoverPointerX - tooltipWidth / 2));
	});

	$effect(() => {
		if (barKey !== lastBarKey) {
			lastBarKey = barKey;
			draftProgramTime = null;
			dragging = false;
			stopWindowListeners();
			hoverTime = null;
			hoverPointerX = 0;
			tooltipWidth = 0;
		}
	});

	$effect(() => {
		// Re-measure the tooltip whenever its content changes, so it can be clamped inside the bar.
		const content = tooltipData;
		const el = tooltipEl;
		if (!content || !el) {
			tooltipWidth = 0;
			return;
		}
		const width = el.getBoundingClientRect().width;
		if (width !== tooltipWidth) tooltipWidth = width;
	});

	$effect(() => () => {
		stopWindowListeners();
	});

	function updateHoverFromClientX(clientX: number) {
		const el = rootEl;
		if (!el) return;
		const rect = el.getBoundingClientRect();
		if (rect.width <= 0) return;
		const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
		barWidth = rect.width;
		hoverPointerX = x;
		hoverTime = duration > 0 ? (x / rect.width) * duration : 0;
	}

	function handlePointerMove(event: PointerEvent) {
		if (event.pointerType === 'touch' && !dragging) return;
		updateHoverFromClientX(event.clientX);
	}

	function handlePointerLeave() {
		if (dragging) return;
		hoverTime = null;
	}

	function handleWindowPointerMove(event: PointerEvent) {
		if (!dragging) return;
		updateHoverFromClientX(event.clientX);
	}

	function handleWindowPointerUp(event: PointerEvent) {
		finishDrag(event);
	}

	function handleWindowPointerCancel() {
		finishDrag(null);
	}

	function handleWindowBlur() {
		finishDrag(null);
	}

	function stopWindowListeners() {
		if (typeof window === 'undefined') return;
		window.removeEventListener('pointermove', handleWindowPointerMove, true);
		window.removeEventListener('pointerup', handleWindowPointerUp, true);
		window.removeEventListener('pointercancel', handleWindowPointerCancel, true);
		window.removeEventListener('blur', handleWindowBlur);
	}

	function finishDrag(event: PointerEvent | null) {
		if (!dragging) return;
		dragging = false;
		stopWindowListeners();
		const el = rootEl;
		if (!event || !el) {
			hoverTime = null;
			return;
		}
		const rect = el.getBoundingClientRect();
		const inside =
			event.clientX >= rect.left &&
			event.clientX <= rect.right &&
			event.clientY >= rect.top &&
			event.clientY <= rect.bottom;
		if (inside) {
			updateHoverFromClientX(event.clientX);
		} else {
			hoverTime = null;
		}
	}

	function handlePointerDown(event: PointerEvent) {
		if (!interactive || dragging || event.button !== 0) return;
		dragging = true;
		updateHoverFromClientX(event.clientX);
		if (typeof window === 'undefined') return;
		window.addEventListener('pointermove', handleWindowPointerMove, true);
		window.addEventListener('pointerup', handleWindowPointerUp, true);
		window.addEventListener('pointercancel', handleWindowPointerCancel, true);
		window.addEventListener('blur', handleWindowBlur);
	}

	function rateLabel(rate: number): string {
		return `${String(Math.round(rate * 100) / 100).replace('.', ',')}×`;
	}
</script>

<div
	bind:this={rootEl}
	class={cn('relative flex h-4 w-full touch-none items-center select-none', className)}
	role="group"
	aria-label={strings.broadcasts.programBarAria}
	onpointermove={handlePointerMove}
	onpointerleave={handlePointerLeave}
	onpointerdown={handlePointerDown}
>
	<div
		class="flex h-1 w-full items-center gap-[2px] rounded-full bg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary/70"
	>
		{#each runs as run (run.id)}
			{@const isGap = run.kind === 'gap'}
			{@const isHovered = hoverRun?.id === run.id}
			<div
				class={cn(
					'min-w-[2px] transition-[height,border-radius] duration-150 ease-out motion-reduce:transition-none',
					isHovered ? 'h-2.5 rounded-[4px]' : 'h-1 rounded-full',
					isGap ? 'program-bar-gap' : 'bg-foreground'
				)}
				style={`flex: ${Math.max(0.0001, run.programEndSeconds - run.programStartSeconds)} 1 0;`}
			></div>
		{/each}
		{#if interactive}
			<input
				type="range"
				class="absolute inset-0 z-20 h-full w-full cursor-grab opacity-0 active:cursor-grabbing"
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

	{#if duration > 0}
		<span
			class="pointer-events-none absolute top-1/2 z-30 -translate-x-1/2 -translate-y-1/2"
			style="left: {cursorPercent}%"
			aria-hidden="true"
			data-slot="broadcast-seek-cursor"
		>
			<span
				class="block h-4 w-[2px] rounded-full bg-amber-400 shadow-[0_0_0_1px_var(--color-background),0_0_12px_var(--color-amber-400)]"
			></span>
			<span
				class="absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-background bg-amber-400 shadow-[0_0_0_1px_var(--color-amber-400),0_0_14px_var(--color-amber-400)]"
			></span>
		</span>
	{/if}

	<span class="sr-only">{formatDuration(displayedTime)} / {formatDuration(duration)}</span>

	{#if tooltipData}
		<div
			bind:this={tooltipEl}
			class="pointer-events-none absolute bottom-full z-[70] mb-2 w-max max-w-full rounded-[7px] border border-border/80 bg-popover px-2 py-1.5 text-left text-popover-foreground shadow-lg"
			style="left: {tooltipLeft}px"
			role="presentation"
			aria-hidden="true"
		>
			<div class="flex items-baseline gap-1.5 leading-none">
				<span class="text-[15px] leading-none font-semibold tabular-nums">
					{formatDuration(hoverProgramTime)}
				</span>
				<span
					class="text-[9px] leading-none font-semibold tracking-[0.08em] text-muted-foreground uppercase"
				>
					ЭФИР
				</span>
			</div>
			<div class="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-none">
				<span
					class="inline-block rounded-[4px] bg-foreground/10 px-1.5 py-0.5 text-[10px] leading-tight font-semibold whitespace-nowrap"
				>
					{tooltipData.badge}
				</span>
				{#if tooltipData.localTime !== null}
					<span
						class="text-[11px] leading-none whitespace-nowrap text-muted-foreground tabular-nums"
					>
						{formatDuration(tooltipData.localTime)} в главе{#if tooltipData.rate !== null}{` · ${rateLabel(tooltipData.rate)}`}{/if}
					</span>
				{:else if tooltipData.gapDuration !== null}
					<span
						class="text-[11px] leading-none whitespace-nowrap text-muted-foreground tabular-nums"
					>
						{formatDuration(tooltipData.gapDuration)}
					</span>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.program-bar-gap {
		background-color: color-mix(in oklab, var(--color-muted) 70%, transparent);
		background-image: repeating-linear-gradient(
			135deg,
			color-mix(in oklab, var(--color-muted-foreground) 60%, transparent) 0 3px,
			transparent 3px 6px
		);
	}
</style>
