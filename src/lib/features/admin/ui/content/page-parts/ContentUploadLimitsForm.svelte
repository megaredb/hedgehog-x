<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { createSettingsEnhance } from './content-enhance';

	let {
		imageMaxBytes,
		audioMaxBytes,
		videoMaxBytes,
		documentMaxBytes
	}: {
		imageMaxBytes: number;
		audioMaxBytes: number;
		videoMaxBytes: number;
		documentMaxBytes: number;
	} = $props();

	const MB = 1024 * 1024;
	let imageMaxMb = $state(Math.round(untrack(() => imageMaxBytes) / MB));
	let audioMaxMb = $state(Math.round(untrack(() => audioMaxBytes) / MB));
	let videoMaxMb = $state(Math.round(untrack(() => videoMaxBytes) / MB));
	let documentMaxMb = $state(Math.round(untrack(() => documentMaxBytes) / MB));
</script>

<form
	method="POST"
	action="?/saveUploadSettings"
	use:enhance={createSettingsEnhance(adminStrings.contentUploadLimitsSaved)}
	class="space-y-3"
>
	<p class="text-xs text-muted-foreground">
		{adminStrings.contentUploadLimitsDesc}
	</p>
	<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
		<label class="space-y-1 text-xs">
			{adminStrings.contentImagesLabel}
			<Input name="imageMaxMb" type="number" min="1" max="2048" bind:value={imageMaxMb} />
		</label>
		<label class="space-y-1 text-xs">
			{adminStrings.contentAudioLabel}
			<Input name="audioMaxMb" type="number" min="1" max="2048" bind:value={audioMaxMb} />
		</label>
		<label class="space-y-1 text-xs">
			{adminStrings.contentVideoLabel}
			<Input name="videoMaxMb" type="number" min="1" max="2048" bind:value={videoMaxMb} />
		</label>
		<label class="space-y-1 text-xs">
			{adminStrings.contentDocumentsLabel}
			<Input name="documentMaxMb" type="number" min="1" max="2048" bind:value={documentMaxMb} />
		</label>
	</div>
	<Button type="submit" size="sm">{adminStrings.contentSaveLimitsBtn}</Button>
</form>
