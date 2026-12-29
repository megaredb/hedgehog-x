<script lang="ts">
	import { untrack } from 'svelte';
	import { RefreshCw } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { adminStrings } from '$lib/shared/constants';
	import { formatBytes, formatDuration, resolveMediaUrl } from '$lib/shared/lib/utils';
	import R2FilePicker from '../R2FilePicker.svelte';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import { chapterFileName } from './chapter-dialog';
	import { probeAudioDuration } from './chapter-audio';
	import ChapterAudioPickButton from './ChapterAudioPickButton.svelte';

	interface Props {
		audioUrl?: string;
		durationSeconds?: number;
		audioSizeBytes?: number | null;
		invalid?: boolean;
		resetKey?: string;
		onnotify: () => void;
	}

	let {
		audioUrl = $bindable(''),
		durationSeconds = $bindable(0),
		audioSizeBytes = $bindable(null),
		invalid = false,
		resetKey = '',
		onnotify
	}: Props = $props();

	let detectingDuration = $state(false);
	let pickerOpen = $state(false);
	let lastResetKey = untrack(() => resetKey);
	const audioPreview = $derived(audioUrl ? resolveMediaUrl(audioUrl) : '');

	$effect(() => {
		if (resetKey === lastResetKey) return;
		lastResetKey = resetKey;
		pickerOpen = false;
	});

	function runProbe(url: string) {
		detectingDuration = true;
		probeAudioDuration(
			url,
			(seconds) => {
				durationSeconds = seconds;
				onnotify();
			},
			() => {
				detectingDuration = false;
			}
		);
	}

	function selectAudio(file: MediaLibraryFile) {
		audioUrl = file.url;
		audioSizeBytes = file.size > 0 ? file.size : null;
		onnotify();
		runProbe(file.url);
	}

	function removeAudio() {
		audioUrl = '';
		audioSizeBytes = null;
		onnotify();
	}
</script>

<div class="space-y-3 rounded-lg border border-border/50 bg-muted/20 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<p class="text-xs font-semibold">{adminStrings.chapterCurrentAudioTitle}</p>
		<div class="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
			<span>
				{#if detectingDuration}
					{adminStrings.chapterDetectingDuration}
				{:else if durationSeconds > 0}
					{formatDuration(durationSeconds)}
				{:else}
					{adminStrings.chapterDurationUnknown}
				{/if}
			</span>
			{#if audioSizeBytes && audioSizeBytes > 0}
				<span>· {formatBytes(audioSizeBytes)}</span>
			{/if}
			{#if audioUrl}
				<Button
					type="button"
					size="xs"
					variant="ghost"
					class="h-6 gap-1 px-1.5 text-[11px]"
					disabled={detectingDuration}
					onclick={() => runProbe(audioUrl)}
					title={adminStrings.chapterRecalculateTitle}
				>
					<RefreshCw class="h-3 w-3 {detectingDuration ? 'animate-spin' : ''}" />
					{adminStrings.chapterRecalculateBtn}
				</Button>
			{/if}
		</div>
	</div>

	{#if audioPreview}
		<audio
			class="w-full"
			controls
			preload="none"
			src={audioPreview}
			aria-label={adminStrings.chapterCurrentAudioAria}
		></audio>
		<p class="truncate font-mono text-[11px] text-muted-foreground">
			{chapterFileName(audioUrl)}
		</p>
	{/if}
	<input type="hidden" name="audioUrl" value={audioUrl} />
	<div class="flex flex-wrap items-center gap-2">
		<ChapterAudioPickButton
			hasAudio={Boolean(audioUrl)}
			id="chapter-audio-picker"
			{invalid}
			describedBy="chapter-save-error"
			onclick={() => (pickerOpen = true)}
		/>
		{#if audioUrl}
			<Button type="button" size="sm" variant="ghost" onclick={removeAudio}>
				{adminStrings.chapterRemoveAudioBtn}
			</Button>
		{/if}
	</div>
	<p class="text-[11px] text-muted-foreground">
		{adminStrings.chapterAudioRequiredHint}
	</p>
</div>

<R2FilePicker bind:open={pickerOpen} type="audio" onSelect={selectAudio} />
