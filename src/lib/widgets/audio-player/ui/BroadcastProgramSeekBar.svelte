<script lang="ts">
	import { isMostReplayedPeak, mostReplayedBucketAtPercent } from '$lib/entities/analytics';
	import { MostReplayedWave } from '$lib/widgets/audio-player/ui/player/index.js';
	import {
		getBroadcastProgramBarRuns,
		type BroadcastProgramBar,
		type BroadcastProgressMarker
	} from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/utils';
	import {
		ProgramSeekTooltip,
		ProgramSeekTrack,
		PROGRAM_SEEK_PENDING_TIMEOUT_MS,
		isProgramSeekPendingSettled,
		isProgramSeekPointerInside,
		isProgramSeekPointerNear,
		programSeekBarKey,
		programSeekClampTime,
		programSeekDisplayedTime,
		programSeekTooltipData,
		resolveProgramSeekHover,
		hasBlockingProgramSeekOverlay,
		seekPercentFromPosition,
		seekPercentFromZoomDrag,
		seekZoomFactorFromDrag
	} from '$lib/widgets/audio-player/ui/seek-parts';

	interface Props {
		bar: BroadcastProgramBar;
		programTime: number;
		class?: string;
		suppressTooltip?: boolean;
		mostReplayed?: number[] | null;
		markers?: BroadcastProgressMarker[];
		spoilersHidden?: boolean;
		onSeek?: (programSeconds: number) => void;
		onPreview?: (programSeconds: number | null) => void;
	}

	let {
		bar,
		programTime,
		class: className = '',
		suppressTooltip = false,
		mostReplayed = null,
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
	let dragging = $state(false);
	let zoomFactor = $state(1);
	let dragStartY = 0;
	let zoomAnchorPercent = $state(0);
	let zoomOriginX = 0;
	let dragBounds = { left: 0, width: 0 };
	let lastPointerClientX = 0;
	let lastPointerClientY = 0;
	let lastPointerType = 'mouse';
	let rootEl = $state<HTMLDivElement | null>(null);

	let lastBarKey = '';

	const duration = $derived(Math.max(0, bar.programDurationSeconds));
	const safeProgramTime = $derived(programSeekClampTime(programTime, duration));
	const displayedTime = $derived(
		programSeekDisplayedTime(draftProgramTime, pendingProgramTime, safeProgramTime, duration)
	);
	const runs = $derived(getBroadcastProgramBarRuns(bar));
	const cursorPercent = $derived(seekPercentFromPosition(displayedTime, duration));
	const interactive = $derived(bar.canSeek && Boolean(onSeek) && duration > 0);
	const barKey = $derived(programSeekBarKey(bar));

	const hover = $derived(resolveProgramSeekHover({ runs, markers, hoverTime, duration, barWidth }));
	const hoverRun = $derived(hover?.run ?? null);
	const hoverProgramTime = $derived(hover?.programTime ?? 0);
	const hoveredMarkers = $derived(hover?.markers ?? []);
	const hoveredMarkerIds = $derived(new Set(hoveredMarkers.map((marker) => marker.id)));
	const tooltipData = $derived(programSeekTooltipData(hoverRun, hoverProgramTime));
	const hasMostReplayed = $derived(Array.isArray(mostReplayed) && mostReplayed.length === 100);
	const hoveredMostReplayedScore = $derived(
		hasMostReplayed && hoverTime !== null && duration > 0
			? (mostReplayed?.[mostReplayedBucketAtPercent((hoverTime / duration) * 100)] ?? 0)
			: 0
	);
	const hoveredMostReplayedPeak = $derived(
		hasMostReplayed && isMostReplayedPeak(hoveredMostReplayedScore)
	);

	$effect(() => {
		if (suppressTooltip) hoverTime = null;
	});
	const tooltipAnchorX = $derived(barLeft + hoverPointerX);

	function clearPendingProgramTime() {
		if (pendingTimer) clearTimeout(pendingTimer);
		pendingTimer = null;
		pendingProgramTime = null;
	}

	$effect(() => {
		if (pendingProgramTime === null) return;
		if (isProgramSeekPendingSettled(safeProgramTime, pendingProgramTime)) clearPendingProgramTime();
	});

	$effect(() => {
		if (barKey !== lastBarKey) {
			lastBarKey = barKey;
			const wasHovering = hoverTime !== null;
			draftProgramTime = null;
			clearPendingProgramTime();
			dragging = false;
			zoomFactor = 1;
			const rangeEl = rootEl?.querySelector<HTMLInputElement>('input[type=range]');
			if (rangeEl) rangeEl.disabled = false;
			stopWindowListeners();
			onPreview?.(null);
			if (wasHovering && rootEl) {
				const rect = rootEl.getBoundingClientRect();
				updateHoverFromClientX(rect.left + Math.min(hoverPointerX, rect.width));
			} else {
				hoverTime = null;
			}
		}
	});

	$effect(() => () => {
		stopWindowListeners();
		if (pendingTimer) clearTimeout(pendingTimer);
	});

	$effect(() => {
		if (typeof document === 'undefined' || !rootEl) return;
		let frame = 0;
		const sync = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				if (rootEl && hasBlockingProgramSeekOverlay(rootEl)) hoverTime = null;
			});
		};
		const observer = new MutationObserver(sync);
		observer.observe(document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['data-state', 'aria-modal', 'role']
		});
		sync();
		return () => {
			observer.disconnect();
			if (frame) cancelAnimationFrame(frame);
		};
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
		if (hasBlockingProgramSeekOverlay(el)) {
			hoverTime = null;
			return;
		}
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
		if (hasBlockingProgramSeekOverlay(el)) {
			hoverTime = null;
			return;
		}
		const rect = el.getBoundingClientRect();
		if (isProgramSeekPointerNear(event.clientX, event.clientY, rect)) {
			updateHoverFromClientX(event.clientX);
		} else if (hoverTime !== null) {
			hoverTime = null;
		}
	}

	function handleWindowLayoutHover() {
		if (dragging || lastPointerType === 'touch') return;
		const el = rootEl;
		if (!el) return;
		if (hasBlockingProgramSeekOverlay(el)) {
			hoverTime = null;
			return;
		}
		const rect = el.getBoundingClientRect();
		if (isProgramSeekPointerNear(lastPointerClientX, lastPointerClientY, rect)) {
			updateHoverFromClientX(lastPointerClientX);
		} else if (hoverTime !== null) {
			hoverTime = null;
		}
	}

	function handleRangeInput(next: number) {
		if (zoomFactor > 1) return;
		draftProgramTime = next;
		onPreview?.(next);
	}

	function commitRangeInput(value: number) {
		const next = Math.max(0, Math.min(value, duration));
		draftProgramTime = null;
		// Keep the indicator at the committed position until the new programTime
		// arrives from the host action / media seek. Without this, live community
		// seek bounces back to the old server/audio time for a network round-trip.
		pendingProgramTime = next;
		if (pendingTimer) clearTimeout(pendingTimer);
		pendingTimer = setTimeout(() => {
			pendingTimer = null;
			pendingProgramTime = null;
		}, PROGRAM_SEEK_PENDING_TIMEOUT_MS);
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
		const factor = seekZoomFactorFromDrag(dragStartY, event.clientY);
		if (factor <= 1) return;
		if (zoomFactor === 1) {
			const rangeEl = rootEl?.querySelector<HTMLInputElement>('input[type=range]');
			if (!rangeEl) return;
			rangeEl.disabled = true;
			const anchorTime = draftProgramTime ?? hoverTime ?? safeProgramTime;
			zoomAnchorPercent =
				duration > 0 ? Math.max(0, Math.min(100, (anchorTime / duration) * 100)) : 0;
			zoomOriginX = event.clientX;
		}
		zoomFactor = factor;
		const percent = seekPercentFromZoomDrag(
			zoomAnchorPercent,
			zoomOriginX,
			event.clientX,
			dragBounds,
			zoomFactor
		);
		const next = Math.max(0, Math.min(duration, (percent / 100) * duration));
		draftProgramTime = next;
		onPreview?.(next);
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
		const zoomed = zoomFactor > 1;
		const zoomedTime = draftProgramTime;
		if (zoomed) {
			zoomFactor = 1;
			const rangeEl = rootEl?.querySelector<HTMLInputElement>('input[type=range]');
			if (rangeEl) rangeEl.disabled = false;
		}
		const el = rootEl;
		if (!event || !el) {
			hoverTime = null;
			if (zoomed) {
				draftProgramTime = null;
				onPreview?.(null);
			}
			return;
		}
		const rect = el.getBoundingClientRect();
		if (isProgramSeekPointerInside(event.clientX, event.clientY, rect)) {
			updateHoverFromClientX(event.clientX);
		} else {
			hoverTime = null;
		}
		if (zoomed && zoomedTime !== null) commitRangeInput(zoomedTime);
	}

	function handlePointerDown(event: PointerEvent) {
		if (!interactive || dragging || event.button !== 0) return;
		if (typeof window !== 'undefined') {
			window.dispatchEvent(
				new CustomEvent('broadcast:program-seek-start', {
					detail: {
						broadcastId: bar.broadcastId,
						mode: bar.mode,
						programTimeSeconds: safeProgramTime
					}
				})
			);
		}
		dragging = true;
		updateHoverFromClientX(event.clientX);
		if (rootEl) {
			const rect = rootEl.getBoundingClientRect();
			dragStartY = event.clientY;
			dragBounds = { left: rect.left, width: rect.width };
			zoomAnchorPercent = duration > 0 ? (displayedTime / duration) * 100 : 0;
			zoomOriginX = event.clientX;
		}
		if (typeof window === 'undefined') return;
		window.addEventListener('pointermove', handleWindowPointerMove, true);
		window.addEventListener('pointerup', handleWindowPointerUp, true);
		window.addEventListener('pointercancel', handleWindowPointerCancel, true);
		window.addEventListener('blur', handleWindowBlur);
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
	<ProgramSeekTrack
		{runs}
		{duration}
		{markers}
		{safeProgramTime}
		{displayedTime}
		{cursorPercent}
		hoveredRunId={hoverRun?.id ?? null}
		{hoveredMarkerIds}
		{spoilersHidden}
		{interactive}
		{zoomFactor}
		{zoomAnchorPercent}
		onRangeInput={handleRangeInput}
		onRangeCommit={commitRangeInput}
	/>

	{#if hasMostReplayed && mostReplayed}
		<div
			class="pointer-events-none absolute bottom-[calc(100%+8px)] left-0 h-5 w-full"
			style="opacity: {hoverTime !== null || dragging ? 1 : 0}; transform: scaleY({hoverTime !==
				null || dragging
				? 1
				: 0.6}); transform-origin: bottom; transition: transform 180ms ease, opacity 150ms ease;"
		>
			<MostReplayedWave buckets={mostReplayed} />
		</div>
	{/if}

	{#if tooltipData && !suppressTooltip}
		<ProgramSeekTooltip
			programTime={hoverProgramTime}
			tooltip={tooltipData}
			{hoveredMarkers}
			{hoveredMostReplayedPeak}
			aboveMostReplayed={hasMostReplayed}
			{zoomFactor}
			{safeProgramTime}
			{spoilersHidden}
			anchorX={tooltipAnchorX}
			anchorTop={barTop}
			{viewportWidth}
		/>
	{/if}
</div>
