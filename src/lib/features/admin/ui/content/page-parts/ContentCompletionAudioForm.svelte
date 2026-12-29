<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { FolderOpen } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Switch } from '$lib/shared/ui/switch';
	import R2FilePicker from '../R2FilePicker.svelte';
	import { fileNameFromUrl } from './content-page';
	import { createSettingsEnhance } from './content-enhance';

	let {
		enabled,
		url,
		bookId = null,
		volumeId = null
	}: {
		enabled: boolean;
		url: string;
		bookId?: string | null;
		volumeId?: string | null;
	} = $props();

	let completionAudioEnabled = $state(untrack(() => enabled));
	let completionAudioUrl = $state(untrack(() => url));
	let mediaPickerOpen = $state(false);

	function handleMediaSelect(file: { url: string }) {
		completionAudioUrl = file.url;
		mediaPickerOpen = false;
	}
</script>

<form
	method="POST"
	action="?/saveCompletionAudioSettings"
	use:enhance={createSettingsEnhance(adminStrings.contentCompletionAudioSaved)}
	class="space-y-3"
>
	<p class="text-xs text-muted-foreground">
		{adminStrings.contentCompletionAudioDesc}
	</p>
	<input type="hidden" name="completionAudioEnabled" value={String(completionAudioEnabled)} />
	<label class="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
		<span>{adminStrings.contentPlayAudioLabel}</span>
		<Switch bind:checked={completionAudioEnabled} aria-label={adminStrings.contentPlayAudioLabel} />
	</label>
	<input type="hidden" name="completionAudioUrl" value={completionAudioUrl} />
	{#if completionAudioUrl}
		<audio
			controls
			preload="none"
			src={resolveMediaUrl(completionAudioUrl)}
			class="w-full"
			aria-label={adminStrings.contentCompletionAudioAria}
		></audio>
		<p class="truncate font-mono text-[11px] text-muted-foreground">
			{fileNameFromUrl(completionAudioUrl)}
		</p>
	{:else}
		<p class="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">
			{adminStrings.contentAudioNotSelected}
		</p>
	{/if}
	<div class="flex flex-wrap items-center gap-2">
		<Button
			type="button"
			variant="outline"
			size="sm"
			class="gap-1.5"
			onclick={() => (mediaPickerOpen = true)}
		>
			<FolderOpen class="h-3.5 w-3.5" />
			{completionAudioUrl ? adminStrings.chapterReplaceAudioR2 : adminStrings.chapterSelectAudioR2}
		</Button>
		{#if completionAudioUrl}
			<Button type="button" variant="ghost" size="sm" onclick={() => (completionAudioUrl = '')}>
				{adminStrings.chapterRemoveAudioBtn}
			</Button>
		{/if}
	</div>
	<Button type="submit" size="sm">{adminStrings.contentSaveAudioBtn}</Button>
</form>

<R2FilePicker
	bind:open={mediaPickerOpen}
	type="audio"
	defaultFolder="audio"
	{bookId}
	{volumeId}
	onSelect={handleMediaSelect}
/>
