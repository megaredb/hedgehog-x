<script module lang="ts">
	import type {
		BookmarkEditorTarget as EditorTarget,
		BookmarkSavePayload as EditorPayload
	} from '$lib/features/bookmarks/ui/bookmark-parts';

	export type BookmarkEditorTarget = EditorTarget;
	export type BookmarkSavePayload = EditorPayload;
</script>

<script lang="ts">
	import { onDestroy } from 'svelte';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { getMediaUrlCandidates } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import {
		BookmarkEditorRangePanel,
		editorInitialRange,
		editorMaxDuration,
		editorSavePayload,
		type EditorRange
	} from '$lib/features/bookmarks/ui/bookmark-parts';

	interface Props {
		open: boolean;
		mode: 'create' | 'edit';
		target: EditorTarget | null;
		saving?: boolean;
		saved?: boolean;
		onSave: (payload: EditorPayload) => void | Promise<void>;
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

	let range = $state<EditorRange>({ startSeconds: 0, hasEnd: false, endSeconds: 30 });
	let previewTime = $state(0);
	let note = $state('');
	let compact = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	let previewAudio: HTMLAudioElement | null = null;
	let isPreviewPlaying = $state(false);
	let previewCandidateIndex = 0;
	let initializedKey = '';

	const maxDuration = $derived(editorMaxDuration(target?.durationSeconds));

	$effect(() => {
		if (!open || !target) {
			initializedKey = '';
			stopPreview();
			return;
		}
		const key = `${mode}:${target.title}:${target.initialStart}:${target.initialEnd ?? ''}:${target.initialNote ?? ''}`;
		if (key === initializedKey) return;
		initializedKey = key;

		const initial = editorInitialRange(target, maxDuration);
		range = initial;
		previewTime = initial.startSeconds;
		note = target.initialNote?.trim() ?? '';
	});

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
			if (range.hasEnd && audio.currentTime >= range.endSeconds) {
				audio.pause();
				isPreviewPlaying = false;
				previewTime = range.startSeconds;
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
				audio.currentTime = range.startSeconds;
				previewTime = range.startSeconds;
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
		await onSave(editorSavePayload(range, note));
	}

	onDestroy(stopPreview);
</script>

<BaseModal
	mobileDrawer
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
			<BookmarkEditorRangePanel
				bind:range
				bind:previewTime
				{maxDuration}
				{isPreviewPlaying}
				canPreview={Boolean(target.audioUrl)}
				onTogglePreview={togglePreview}
				borderless={mode === 'create'}
			/>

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
		{#if !(compact && mode === 'create')}
			<Button variant="outline" onclick={handleClose}>{strings.common.cancel}</Button>
		{/if}
		<Button
			onclick={submit}
			loading={saving}
			disabled={range.hasEnd && range.endSeconds <= range.startSeconds}
		>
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
