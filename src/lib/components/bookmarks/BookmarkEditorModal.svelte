<script lang="ts">
	import { onDestroy } from 'svelte';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import TimecodeInput from '$lib/components/audio/TimecodeInput.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Switch } from '$lib/components/ui/switch';
	import { formatDuration } from '$lib/utils/time';
	import { getMediaUrlCandidates } from '$lib/utils/mirror';
	import { Bookmark as BookmarkIcon, Pause, Play } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	export interface BookmarkEditorTarget {
		title: string;
		subtitle?: string | null;
		audioUrl?: string | null;
		durationSeconds: number;
		initialStart: number;
		initialEnd?: number | null;
		initialNote?: string | null;
	}

	export interface BookmarkSavePayload {
		timestampSeconds: number;
		endTimestampSeconds: number | null;
		note: string;
	}

	interface Props {
		open: boolean;
		mode: 'create' | 'edit';
		target: BookmarkEditorTarget | null;
		saving?: boolean;
		saved?: boolean;
		onSave: (payload: BookmarkSavePayload) => void | Promise<void>;
		onClose?: () => void;
	}

	let {
		open = $bindable(false),
		mode,
		target,
		saving = false,
		saved = false,
		onSave,
		onClose
	}: Props = $props();

	let startSeconds = $state(0);
	let hasEnd = $state(false);
	let endSeconds = $state(30);
	let note = $state('');

	let previewAudio: HTMLAudioElement | null = null;
	let isPreviewPlaying = $state(false);
	let previewTime = $state(0);
	let previewCandidateIndex = 0;
	let initializedKey = '';

	const maxDuration = $derived(Math.max(10, Math.ceil(target?.durationSeconds || 300)));

	$effect(() => {
		if (!open || !target) {
			initializedKey = '';
			stopPreview();
			return;
		}
		const key = `${mode}:${target.title}:${target.initialStart}:${target.initialEnd ?? ''}:${target.initialNote ?? ''}`;
		if (key === initializedKey) return;
		initializedKey = key;

		const safeStart = Math.max(0, Math.min(maxDuration - 1, Math.floor(target.initialStart || 0)));
		const initialHasEnd = target.initialEnd != null && target.initialEnd > safeStart;
		const safeEnd = initialHasEnd
			? Math.min(maxDuration, Math.max(safeStart + 1, Math.floor(target.initialEnd!)))
			: Math.min(maxDuration, safeStart + 30);

		startSeconds = safeStart;
		hasEnd = initialHasEnd;
		endSeconds = safeEnd;
		note = target.initialNote?.trim() ?? '';
		previewTime = safeStart;
	});

	const selectionLeftPct = $derived(
		maxDuration > 0 ? Math.max(0, Math.min(100, (startSeconds / maxDuration) * 100)) : 0
	);
	const selectionWidthPct = $derived(
		hasEnd && maxDuration > 0
			? Math.max(
					0,
					Math.min(100 - selectionLeftPct, ((endSeconds - startSeconds) / maxDuration) * 100)
				)
			: 0
	);
	const playheadPct = $derived(
		maxDuration > 0 ? Math.max(0, Math.min(100, (previewTime / maxDuration) * 100)) : 0
	);
	const fragmentDuration = $derived(hasEnd ? Math.max(0, endSeconds - startSeconds) : 0);

	function setStart(next: number) {
		const clamped = Math.max(0, Math.min(maxDuration - 1, Math.floor(next)));
		startSeconds = clamped;
		if (endSeconds <= clamped) {
			endSeconds = Math.min(maxDuration, clamped + 30);
		}
		previewTime = clamped;
	}

	function setEnd(next: number) {
		endSeconds = Math.max(startSeconds + 1, Math.min(maxDuration, Math.floor(next)));
	}

	function toggleHasEnd(checked: boolean) {
		hasEnd = checked;
		if (checked && endSeconds <= startSeconds) {
			endSeconds = Math.min(maxDuration, startSeconds + 30);
		}
	}

	// Draggable handles on the single timeline track.
	let trackEl = $state<HTMLDivElement | null>(null);
	let dragging = $state<'start' | 'end' | null>(null);

	const endPct = $derived(
		maxDuration > 0 ? Math.max(0, Math.min(100, (endSeconds / maxDuration) * 100)) : 0
	);

	function secondsFromClientX(clientX: number): number {
		if (!trackEl) return startSeconds;
		const rect = trackEl.getBoundingClientRect();
		if (rect.width <= 0) return startSeconds;
		const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
		return Math.round(ratio * maxDuration);
	}

	function applyDrag(kind: 'start' | 'end', clientX: number) {
		const seconds = secondsFromClientX(clientX);
		if (kind === 'start') {
			setStart(hasEnd ? Math.min(seconds, endSeconds - 1) : seconds);
		} else {
			setEnd(Math.max(seconds, startSeconds + 1));
		}
	}

	function beginDrag(kind: 'start' | 'end', event: PointerEvent) {
		event.preventDefault();
		event.stopPropagation();
		dragging = kind;
		applyDrag(kind, event.clientX);
		const move = (moveEvent: PointerEvent) => applyDrag(kind, moveEvent.clientX);
		const stop = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', stop);
			window.removeEventListener('pointercancel', stop);
			dragging = null;
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', stop);
		window.addEventListener('pointercancel', stop);
	}

	function nudgeHandle(kind: 'start' | 'end', delta: number) {
		if (kind === 'start') {
			setStart(hasEnd ? Math.min(startSeconds + delta, endSeconds - 1) : startSeconds + delta);
		} else {
			setEnd(endSeconds + delta);
		}
	}

	function handleHandleKeydown(kind: 'start' | 'end', event: KeyboardEvent) {
		const step = event.shiftKey ? 30 : 5;
		if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
			event.preventDefault();
			nudgeHandle(kind, -step);
		} else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
			event.preventDefault();
			nudgeHandle(kind, step);
		} else if (event.key === 'Home') {
			event.preventDefault();
			if (kind === 'start') setStart(0);
			else setEnd(startSeconds + 1);
		} else if (event.key === 'End') {
			event.preventDefault();
			if (kind === 'start') setStart(hasEnd ? endSeconds - 1 : maxDuration);
			else setEnd(maxDuration);
		}
	}

	function stopPreview() {
		if (previewAudio) {
			previewAudio.pause();
			previewAudio.src = '';
			previewAudio = null;
		}
		isPreviewPlaying = false;
	}

	async function togglePreview() {
		if (!target?.audioUrl) return;
		if (isPreviewPlaying && previewAudio) {
			previewAudio.pause();
			isPreviewPlaying = false;
			return;
		}

		stopPreview();
		const candidates = getMediaUrlCandidates(target.audioUrl);
		if (candidates.length === 0) return;

		const audio = new Audio();
		audio.preload = 'metadata';
		previewCandidateIndex = 0;
		previewAudio = audio;

		audio.addEventListener('timeupdate', () => {
			previewTime = audio.currentTime;
			if (hasEnd && audio.currentTime >= endSeconds) {
				audio.pause();
				isPreviewPlaying = false;
				previewTime = startSeconds;
			}
		});
		audio.addEventListener('pause', () => {
			isPreviewPlaying = false;
		});
		audio.addEventListener('error', () => {
			if (previewCandidateIndex + 1 < candidates.length) {
				previewCandidateIndex += 1;
				audio.src = candidates[previewCandidateIndex];
				audio.load();
			} else {
				isPreviewPlaying = false;
			}
		});

		audio.src = candidates[0];
		const playStart = async () => {
			try {
				audio.currentTime = startSeconds;
				previewTime = startSeconds;
				await audio.play();
				isPreviewPlaying = true;
			} catch {
				isPreviewPlaying = false;
			}
		};

		if (audio.readyState >= 1) {
			await playStart();
		} else {
			audio.addEventListener(
				'loadedmetadata',
				() => {
					void playStart();
				},
				{ once: true }
			);
			audio.load();
		}
	}

	function handleClose() {
		stopPreview();
		open = false;
		onClose?.();
	}

	async function submit() {
		stopPreview();
		await onSave({
			timestampSeconds: startSeconds,
			endTimestampSeconds: hasEnd && endSeconds > startSeconds ? endSeconds : null,
			note: note.trim()
		});
	}

	onDestroy(stopPreview);
</script>

<BaseModal
	bind:open
	title={mode === 'create' ? strings.bookmarks.addModalTitle : strings.bookmarks.editorEditTitle}
	description={target
		? target.subtitle
			? `${target.title} · ${target.subtitle}`
			: target.title
		: undefined}
	widthClass="sm:max-w-xl"
	onClose={handleClose}
>
	{#if target}
		<div class="space-y-4 py-1">
			<!-- Interactive chapter timeline range visualizer -->
			<div class="space-y-3 rounded-2xl border border-border/60 bg-muted/25 p-4">
				<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
					<span class="inline-flex items-center gap-1.5 font-semibold text-foreground">
						<BookmarkIcon class="h-3.5 w-3.5 text-primary" />
						<span
							>{hasEnd
								? strings.bookmarks.editorClipSegment
								: strings.bookmarks.editorTimelineMark}</span
						>
					</span>
					<Badge variant="secondary" class="font-mono text-[11px]">
						{#if hasEnd}
							{formatDuration(startSeconds)} – {formatDuration(endSeconds)} ({formatDuration(
								fragmentDuration
							)})
						{:else}
							{formatDuration(startSeconds)}
						{/if}
					</Badge>
				</div>

				<div class="space-y-2">
					<!-- Interactive timeline: drag the handles right on the line -->
					<div class="relative h-7 w-full touch-none select-none" bind:this={trackEl}>
						<div
							class="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-muted"
						></div>
						{#if hasEnd}
							<div
								class="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-primary/80"
								style="left: {selectionLeftPct}%; width: {selectionWidthPct}%;"
							></div>
						{:else}
							<div
								class="absolute top-1/2 h-3 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
								style="left: {selectionLeftPct}%;"
							></div>
						{/if}
						{#if isPreviewPlaying}
							<div
								class="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-foreground"
								style="left: {playheadPct}%;"
							></div>
						{/if}
						<button
							type="button"
							role="slider"
							aria-label={strings.bookmarks.editorStartAria}
							aria-valuemin={0}
							aria-valuemax={maxDuration}
							aria-valuenow={startSeconds}
							aria-valuetext={formatDuration(startSeconds)}
							class="absolute top-1/2 z-10 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-primary bg-background shadow-sm transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {dragging ===
							'start'
								? 'scale-110 cursor-grabbing'
								: ''}"
							style="left: {selectionLeftPct}%;"
							onpointerdown={(event) => beginDrag('start', event)}
							onkeydown={(event) => handleHandleKeydown('start', event)}
						></button>
						{#if hasEnd}
							<button
								type="button"
								role="slider"
								aria-label={strings.bookmarks.editorEndAria}
								aria-valuemin={startSeconds + 1}
								aria-valuemax={maxDuration}
								aria-valuenow={endSeconds}
								aria-valuetext={formatDuration(endSeconds)}
								class="absolute top-1/2 z-10 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-primary bg-background shadow-sm transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {dragging ===
								'end'
									? 'scale-110 cursor-grabbing'
									: ''}"
								style="left: {endPct}%;"
								onpointerdown={(event) => beginDrag('end', event)}
								onkeydown={(event) => handleHandleKeydown('end', event)}
							></button>
						{/if}
					</div>

					<div class="flex items-center justify-between gap-2 pt-0.5 text-xs">
						<span class="text-muted-foreground">{strings.bookmarks.editorSpecifyEnd}</span>
						<Switch
							checked={hasEnd}
							onCheckedChange={toggleHasEnd}
							aria-label={strings.bookmarks.editorSpecifyEnd}
						/>
					</div>
				</div>

				<!-- Single-line timecode controls + preview play -->
				<div class="flex flex-wrap items-end gap-2 pt-1">
					<div class="min-w-[110px] flex-1">
						<TimecodeInput
							label={strings.bookmarks.editorStartLabel}
							value={startSeconds}
							onchange={(v) => setStart(v)}
						/>
					</div>
					{#if hasEnd}
						<div class="min-w-[110px] flex-1">
							<TimecodeInput
								label={strings.bookmarks.editorEndLabel}
								value={endSeconds}
								min={startSeconds + 1}
								onchange={(v) => setEnd(v)}
							/>
						</div>
					{/if}
					{#if target.audioUrl}
						<Button
							type="button"
							variant="secondary"
							size="sm"
							class="h-9 gap-1.5"
							onclick={togglePreview}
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

			<div class="space-y-1.5">
				<label for="bookmark-note" class="text-xs font-medium text-muted-foreground">
					{strings.bookmarks.editorNoteLabel}
				</label>
				<Input
					id="bookmark-note"
					bind:value={note}
					placeholder={strings.bookmarks.editorNotePlaceholder}
					maxlength={500}
				/>
			</div>
		</div>
	{/if}

	{#snippet footer()}
		<Button variant="outline" onclick={handleClose}>{strings.common.cancel}</Button>
		<Button onclick={submit} disabled={saving || (hasEnd && endSeconds <= startSeconds)}>
			{#if saved}
				{strings.bookmarks.editorSaved}
			{:else if saving}
				{strings.bookmarks.editorSaving}
			{:else}
				{strings.bookmarks.saveBookmark}
			{/if}
		</Button>
	{/snippet}
</BaseModal>
