<script lang="ts">
	import { Bookmark as BookmarkIcon, Pause, Play } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Switch } from '$lib/shared/ui/switch';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import {
		editorDragEnd,
		editorDragStart,
		editorGeometry,
		editorKeydown,
		editorRangeLabel,
		editorSecondsFromClientX,
		editorSetEnd,
		editorSetStart,
		editorToggleHasEnd,
		type EditorHandle,
		type EditorRange
	} from './bookmark-editor';

	interface Props {
		range: EditorRange;
		previewTime: number;
		maxDuration: number;
		isPreviewPlaying: boolean;
		canPreview: boolean;
		onTogglePreview: () => void;
		borderless?: boolean;
		/** Documents/timestamps may need only a start point (e.g. moment submission). */
		showEndToggle?: boolean;
	}

	let {
		range = $bindable(),
		previewTime = $bindable(),
		maxDuration,
		isPreviewPlaying,
		canPreview,
		onTogglePreview,
		borderless = false,
		showEndToggle = true
	}: Props = $props();

	let trackEl = $state<HTMLDivElement | null>(null);
	let dragging = $state<EditorHandle | null>(null);

	const geometry = $derived(editorGeometry(range, maxDuration, previewTime));
	const rangeLabel = $derived(editorRangeLabel(range));

	function setStart(next: number) {
		range = editorSetStart(range, next, maxDuration);
		previewTime = range.startSeconds;
	}

	function setEnd(next: number) {
		range = editorSetEnd(range, next, maxDuration);
	}

	function toggleHasEnd(checked: boolean) {
		range = editorToggleHasEnd(range, checked, maxDuration);
	}

	function secondsFromClientX(clientX: number): number | null {
		return editorSecondsFromClientX(clientX, trackEl?.getBoundingClientRect() ?? null, maxDuration);
	}

	function applyDrag(kind: EditorHandle, clientX: number) {
		const seconds = secondsFromClientX(clientX);
		if (seconds === null) return;
		if (kind === 'start') {
			range = editorDragStart(range, seconds, maxDuration);
			previewTime = range.startSeconds;
		} else {
			range = editorDragEnd(range, seconds, maxDuration);
		}
	}

	function beginDrag(kind: EditorHandle, event: PointerEvent) {
		if (dragging) return;
		event.preventDefault();
		event.stopPropagation();
		dragging = kind;
		try {
			(event.currentTarget as HTMLElement | null)?.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events have no active pointer to capture.
		}
		applyDrag(kind, event.clientX);
		const pointerId = event.pointerId;
		const move = (moveEvent: PointerEvent) => {
			if (moveEvent.pointerId !== pointerId) return;
			moveEvent.preventDefault();
			applyDrag(kind, moveEvent.clientX);
		};
		const stop = (stopEvent: PointerEvent) => {
			if (stopEvent.pointerId !== pointerId) return;
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', stop);
			window.removeEventListener('pointercancel', stop);
			dragging = null;
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', stop);
		window.addEventListener('pointercancel', stop);
	}

	function beginTrackDrag(event: PointerEvent) {
		if (event.button !== 0 || !event.isPrimary) return;
		if ((event.target as HTMLElement | null)?.closest('[role="slider"]')) return;
		const seconds = secondsFromClientX(event.clientX);
		if (seconds === null) return;
		let kind: EditorHandle = 'start';
		if (range.hasEnd) {
			const startDistance = Math.abs(seconds - range.startSeconds);
			const endDistance = Math.abs(seconds - range.endSeconds);
			kind = endDistance < startDistance ? 'end' : 'start';
		}
		beginDrag(kind, event);
	}

	function handleHandleKeydown(kind: EditorHandle, event: KeyboardEvent) {
		const next = editorKeydown(range, kind, event.key, event.shiftKey, maxDuration);
		if (!next) return;
		event.preventDefault();
		range = next;
		if (kind === 'start') previewTime = next.startSeconds;
	}
</script>

<!-- Interactive chapter timeline range visualizer -->
<div
	data-vaul-no-drag=""
	class={borderless ? 'space-y-3' : 'space-y-3 rounded-2xl border border-border/60 bg-muted/25 p-4'}
>
	<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
		<span class="inline-flex items-center gap-1.5 font-semibold text-foreground">
			<BookmarkIcon class="h-3.5 w-3.5 text-primary" />
			<span
				>{range.hasEnd
					? strings.bookmarks.editorClipSegment
					: strings.bookmarks.editorTimelineMark}</span
			>
		</span>
		<Badge variant="secondary" class="font-mono text-[11px]">
			{rangeLabel}
		</Badge>
	</div>

	<div class="space-y-2">
		<!-- Interactive timeline: drag the handles right on the line -->
		<div
			class="relative h-7 w-full cursor-pointer touch-none select-none"
			style="touch-action: none"
			role="group"
			aria-label={strings.bookmarks.editorTimelineMark}
			onpointerdown={beginTrackDrag}
			bind:this={trackEl}
		>
			<div class="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-muted"></div>
			{#if range.hasEnd}
				<div
					class="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-primary/80"
					style="left: {geometry.leftPct}%; width: {geometry.widthPct}%;"
				></div>
			{:else}
				<div
					class="absolute top-1/2 h-3 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
					style="left: {geometry.leftPct}%;"
				></div>
			{/if}
			{#if isPreviewPlaying}
				<div
					class="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-foreground"
					style="left: {geometry.playheadPct}%;"
				></div>
			{/if}
			<button
				type="button"
				role="slider"
				aria-label={strings.bookmarks.editorStartAria}
				aria-valuemin={0}
				aria-valuemax={maxDuration}
				aria-valuenow={range.startSeconds}
				aria-valuetext={formatDuration(range.startSeconds)}
				class="absolute top-1/2 z-10 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-primary bg-background shadow-sm transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {dragging ===
				'start'
					? 'scale-110 cursor-grabbing'
					: ''}"
				style="left: {geometry.leftPct}%;"
				onpointerdown={(event) => beginDrag('start', event)}
				onkeydown={(event) => handleHandleKeydown('start', event)}
			></button>
			{#if range.hasEnd}
				<button
					type="button"
					role="slider"
					aria-label={strings.bookmarks.editorEndAria}
					aria-valuemin={range.startSeconds + 1}
					aria-valuemax={maxDuration}
					aria-valuenow={range.endSeconds}
					aria-valuetext={formatDuration(range.endSeconds)}
					class="absolute top-1/2 z-10 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-primary bg-background shadow-sm transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {dragging ===
					'end'
						? 'scale-110 cursor-grabbing'
						: ''}"
					style="left: {geometry.endPct}%;"
					onpointerdown={(event) => beginDrag('end', event)}
					onkeydown={(event) => handleHandleKeydown('end', event)}
				></button>
			{/if}
		</div>

		{#if showEndToggle}
			<div class="flex items-center justify-between gap-2 pt-0.5 text-xs">
				<span class="text-muted-foreground">{strings.bookmarks.editorSpecifyEnd}</span>
				<Switch
					checked={range.hasEnd}
					onCheckedChange={toggleHasEnd}
					aria-label={strings.bookmarks.editorSpecifyEnd}
				/>
			</div>
		{/if}
	</div>

	<!-- Single-line timecode controls + preview play -->
	<div class="flex flex-wrap items-end gap-2 pt-1">
		<div class="min-w-[110px] flex-1">
			<TimecodeInput
				label={strings.bookmarks.editorStartLabel}
				value={range.startSeconds}
				onchange={(v) => setStart(v)}
			/>
		</div>
		{#if range.hasEnd}
			<div class="min-w-[110px] flex-1">
				<TimecodeInput
					label={strings.bookmarks.editorEndLabel}
					value={range.endSeconds}
					min={range.startSeconds + 1}
					onchange={(v) => setEnd(v)}
				/>
			</div>
		{/if}
		{#if canPreview}
			<Button
				type="button"
				variant="secondary"
				size="sm"
				class="h-9 gap-1.5"
				onclick={onTogglePreview}
			>
				{#if isPreviewPlaying}
					<Pause class="h-3.5 w-3.5 fill-current" />
					<span>{strings.bookmarks.editorStopPreview}</span>
				{:else}
					<Play class="h-3.5 w-3.5 fill-current" />
					<span>{strings.bookmarks.editorPreview}</span>
				{/if}
			</Button>
		{/if}
	</div>
</div>
