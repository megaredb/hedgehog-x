<script lang="ts">
	import {
		broadcastProgramBarBadge,
		broadcastProgramBarLocalTime,
		findBroadcastProgramBarRun,
		getBroadcastProgramBarRuns,
		type BroadcastProgramBar
	} from '$lib/entities/broadcast';
	import {
		broadcastProgressMarkerKindLabel,
		findBroadcastProgressMarkersNear,
		isBroadcastProgressMarkerRevealed,
		type BroadcastProgressMarker
	} from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/utils';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { formatPlaybackRate } from '$lib/shared/settings';

	interface Props {
		bar: BroadcastProgramBar;
		programTime: number;
		class?: string;
		markers?: BroadcastProgressMarker[];
		spoilersHidden?: boolean;
		onSeek?: (programSeconds: number) => void;
		onPreview?: (programSeconds: number | null) => void;
	}

	let {
		bar,
		programTime,
		class: className = '',
		markers = [],
		spoilersHidden = false,
		onSeek,
		onPreview
	}: Props = $props();

	let draftProgramTime = $state<number | null>(null);
	let pendingProgramTime = $state<number | null>(null);
	let pendingTimer: ReturnType<typeof setTimeout> | null = null;
	let hoverTime = $state<number | null>(null);
	let hoverPointerX = $state(0);
	let barWidth = $state(0);
	let barLeft = $state(0);
	let barTop = $state(0);
	let viewportWidth = $state(0);
	let tooltipWidth = $state(0);
	let dragging = $state(false);
	let lastPointerClientX = 0;
	let lastPointerClientY = 0;
	let lastPointerType = 'mouse';
	let rootEl = $state<HTMLDivElement | null>(null);
	let tooltipEl = $state<HTMLDivElement | null>(null);

	let lastBarKey = '';

	const duration = $derived(Math.max(0, bar.programDurationSeconds));
	const safeProgramTime = $derived(
		Math.max(0, Math.min(Number.isFinite(programTime) ? programTime : 0, duration))
	);
	const displayedTime = $derived(
		Math.max(0, Math.min(draftProgramTime ?? pendingProgramTime ?? safeProgramTime, duration))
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
	const hoveredMarkers = $derived.by(() => {
		if (hoverTime === null || duration <= 0 || barWidth <= 0) return [];
		const tolerance = (10 / Math.max(1, barWidth)) * duration;
		return findBroadcastProgressMarkersNear(markers, hoverProgramTime, tolerance);
	});
	const hoveredMarkerIds = $derived(new Set(hoveredMarkers.map((marker) => marker.id)));

	function markerToneClass(kind: BroadcastProgressMarker['kind']): string {
		if (kind === 'bookmark') return 'bg-warning-500';
		if (kind === 'illustration') return 'bg-violet-500';
		return 'bg-success-500';
	}

	function markerDotClass(kind: BroadcastProgressMarker['kind']): string {
		if (kind === 'bookmark') return 'bg-warning-400';
		if (kind === 'illustration') return 'bg-violet-400';
		return 'bg-success-400';
	}

	function markerRevealed(marker: BroadcastProgressMarker): boolean {
		return isBroadcastProgressMarkerRevealed(marker, safeProgramTime, spoilersHidden);
	}

	function markerLeft(marker: BroadcastProgressMarker): string {
		return duration > 0
			? `${Math.max(0, Math.min(100, (marker.programTimeSeconds / duration) * 100))}%`
			: '0%';
	}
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
	const tooltipViewportLeft = $derived.by(() => {
		const gutter = 8;
		const desired = barLeft + hoverPointerX - tooltipWidth / 2;
		const max = Math.max(gutter, viewportWidth - tooltipWidth - gutter);
		return Math.min(max, Math.max(gutter, desired));
	});

	function clearPendingProgramTime() {
		if (pendingTimer) clearTimeout(pendingTimer);
		pendingTimer = null;
		pendingProgramTime = null;
	}

	$effect(() => {
		if (pendingProgramTime === null) return;
		if (Math.abs(safeProgramTime - pendingProgramTime) <= 1.25) clearPendingProgramTime();
	});

	$effect(() => {
		if (barKey !== lastBarKey) {
			lastBarKey = barKey;
			const wasHovering = hoverTime !== null;
			draftProgramTime = null;
			clearPendingProgramTime();
			dragging = false;
			stopWindowListeners();
			tooltipWidth = 0;
			onPreview?.(null);
			if (wasHovering && rootEl) {
				const rect = rootEl.getBoundingClientRect();
				updateHoverFromClientX(rect.left + Math.min(hoverPointerX, rect.width));
			} else {
				hoverTime = null;
			}
		}
	});

	$effect(() => {
		// Re-measure the tooltip whenever its content changes, so it can be clamped inside the bar.
		const content = tooltipData;
		const hovered = hoveredMarkers;
		void safeProgramTime;
		void spoilersHidden;
		const el = tooltipEl;
		if (!content || !el) {
			tooltipWidth = 0;
			return;
		}
		void hovered;
		// Top-layer popover: escapes overflow/transform clipping in Safari. The
		// element is display:none before showPopover, so open it before measuring.
		if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) {
			try {
				el.showPopover();
			} catch {
				// Older browsers without popover still render the fixed tooltip.
			}
		}
		const width = el.getBoundingClientRect().width;
		if (width !== tooltipWidth) tooltipWidth = width;
	});

	$effect(() => () => {
		stopWindowListeners();
		if (pendingTimer) clearTimeout(pendingTimer);
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		window.addEventListener('pointermove', handleWindowHoverMove, true);
		window.addEventListener('scroll', handleWindowLayoutHover, true);
		window.addEventListener('resize', handleWindowLayoutHover);
		return () => {
			window.removeEventListener('pointermove', handleWindowHoverMove, true);
			window.removeEventListener('scroll', handleWindowLayoutHover, true);
			window.removeEventListener('resize', handleWindowLayoutHover);
		};
	});

	function updateHoverFromClientX(clientX: number) {
		const el = rootEl;
		if (!el) return;
		const rect = el.getBoundingClientRect();
		if (rect.width <= 0) return;
		const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
		barWidth = rect.width;
		barLeft = rect.left;
		barTop = rect.top;
		viewportWidth = window.innerWidth;
		hoverPointerX = x;
		hoverTime = duration > 0 ? (x / rect.width) * duration : 0;
	}

	function handlePointerMove(event: PointerEvent) {
		if (event.pointerType === 'touch' && !dragging) return;
		updateHoverFromClientX(event.clientX);
	}

	function handlePointerEnter(event: PointerEvent) {
		handlePointerMove(event);
	}

	function handleWindowHoverMove(event: PointerEvent) {
		lastPointerClientX = event.clientX;
		lastPointerClientY = event.clientY;
		lastPointerType = event.pointerType;
		if (dragging || event.pointerType === 'touch') return;
		const el = rootEl;
		if (!el) return;
		const rect = el.getBoundingClientRect();
		const inside =
			event.clientX >= rect.left - 2 &&
			event.clientX <= rect.right + 2 &&
			event.clientY >= rect.top - 4 &&
			event.clientY <= rect.bottom + 4;
		if (inside) {
			updateHoverFromClientX(event.clientX);
		} else if (hoverTime !== null) {
			hoverTime = null;
		}
	}

	function handleWindowLayoutHover() {
		if (dragging || lastPointerType === 'touch') return;
		const el = rootEl;
		if (!el) return;
		const rect = el.getBoundingClientRect();
		const inside =
			lastPointerClientX >= rect.left - 2 &&
			lastPointerClientX <= rect.right + 2 &&
			lastPointerClientY >= rect.top - 4 &&
			lastPointerClientY <= rect.bottom + 4;
		if (inside) {
			updateHoverFromClientX(lastPointerClientX);
		} else if (hoverTime !== null) {
			hoverTime = null;
		}
	}

	function handleRangeInput(event: Event & { currentTarget: HTMLInputElement }) {
		const next = Number(event.currentTarget.value);
		draftProgramTime = next;
		onPreview?.(next);
	}

	function commitRangeInput(event: Event & { currentTarget: HTMLInputElement }) {
		const next = Math.max(0, Math.min(Number(event.currentTarget.value), duration));
		draftProgramTime = null;
		// Keep the indicator at the committed position until the new programTime
		// arrives from the host action / media seek. Without this, live community
		// seek bounces back to the old server/audio time for a network round-trip.
		pendingProgramTime = next;
		if (pendingTimer) clearTimeout(pendingTimer);
		pendingTimer = setTimeout(() => {
			pendingTimer = null;
			pendingProgramTime = null;
		}, 4000);
		onSeek?.(next);
		onPreview?.(null);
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
		return formatPlaybackRate(rate);
	}
</script>

<div
	bind:this={rootEl}
	class={cn('relative flex h-5 w-full touch-none items-center select-none', className)}
	role="group"
	aria-label={strings.broadcasts.programBarAria}
	onpointerenter={handlePointerEnter}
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
		{#if duration > 0 && markers.length > 0}
			<div class="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
				{#each markers as marker (marker.id)}
					{@const hovered = hoveredMarkerIds.has(marker.id)}
					{@const reached = marker.programTimeSeconds <= safeProgramTime + 0.05}
					{@const revealed = markerRevealed(marker)}
					{#if marker.endProgramTimeSeconds && marker.endProgramTimeSeconds > marker.programTimeSeconds}
						<span
							class="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-warning-400/25"
							style="left: {markerLeft(marker)}; width: {Math.max(
								0,
								((marker.endProgramTimeSeconds - marker.programTimeSeconds) / duration) * 100
							)}%"
						></span>
					{/if}
					<span
						data-slot="broadcast-program-marker"
						data-kind={marker.kind}
						data-reached={reached ? 'true' : 'false'}
						data-revealed={revealed ? 'true' : 'false'}
						class={cn(
							'pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_0_1px_var(--color-background)] transition-[height,width,opacity] duration-150',
							markerToneClass(marker.kind),
							hovered ? 'z-20 w-[3px]' : 'w-[2px]',
							reached ? 'h-3 opacity-100' : 'h-2 opacity-65',
							!revealed && marker.kind !== 'bookmark' ? 'opacity-50 saturate-50' : ''
						)}
						style="left: {markerLeft(marker)}"
					></span>
				{/each}
			</div>
		{/if}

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
				oninput={handleRangeInput}
				onchange={commitRangeInput}
			/>
		{/if}
	</div>

	{#if duration > 0}
		<span
			class="pointer-events-none absolute top-1/2 z-30 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-background bg-warning-400 shadow-[0_0_0_1px_var(--color-warning-400),0_0_14px_var(--color-warning-400)]"
			style="left: {cursorPercent}%"
			aria-hidden="true"
			data-slot="broadcast-seek-cursor"
		></span>
	{/if}

	<span class="sr-only">{formatDuration(displayedTime)} / {formatDuration(duration)}</span>

	{#if tooltipData}
		<div
			bind:this={tooltipEl}
			popover="manual"
			class="pointer-events-none fixed z-[120] m-0 w-max max-w-[calc(100vw-1rem)] rounded-[7px] border border-border/80 bg-popover px-2 py-1.5 text-left text-popover-foreground shadow-lg"
			style="left: {tooltipViewportLeft}px; top: {barTop -
				8}px; right: auto; bottom: auto; margin: 0; transform: translateY(-100%);"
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
			{#if hoveredMarkers.length > 0}
				<div class="mt-2 space-y-1.5 border-t border-border/60 pt-1.5">
					{#each hoveredMarkers as marker (marker.id)}
						{@const revealed = markerRevealed(marker)}
						<div class="flex items-start gap-1.5">
							<span
								class={cn('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', markerDotClass(marker.kind))}
							></span>
							<div class="min-w-0">
								<p class="text-[10px] leading-tight font-semibold">
									{broadcastProgressMarkerKindLabel(
										marker.kind
									)}{#if marker.endProgramTimeSeconds}{` · ${formatDuration(marker.programTimeSeconds)}–${formatDuration(marker.endProgramTimeSeconds)}`}{/if}
								</p>
								{#if revealed}
									{#if marker.label}
										<p class="mt-0.5 text-[11px] leading-snug break-words">
											{marker.label}
										</p>
									{/if}
									{#if marker.caption && marker.caption !== marker.label}
										<p class="mt-0.5 text-[10px] leading-snug break-words text-muted-foreground">
											{marker.caption}
										</p>
									{/if}
								{:else}
									<p class="mt-0.5 text-[10px] leading-snug text-muted-foreground">
										Спойлер — откроется при достижении таймкода
									</p>
								{/if}
								<p class="mt-0.5 text-[10px] leading-snug break-words text-muted-foreground">
									{marker.volumeTitle ? `Том «${marker.volumeTitle}» · ` : ''}{marker.itemTitle}
								</p>
							</div>
						</div>
					{/each}
				</div>
			{/if}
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
