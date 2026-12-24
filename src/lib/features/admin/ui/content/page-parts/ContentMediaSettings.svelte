<script lang="ts">
	import { onMount } from 'svelte';
	import { Upload } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import type { SiteMirror } from '$lib/shared/types';
	import ContentUploadLimitsForm from './ContentUploadLimitsForm.svelte';
	import ContentCompletionAudioForm from './ContentCompletionAudioForm.svelte';
	import ContentMirrorSettingsForm from './ContentMirrorSettingsForm.svelte';

	let {
		uploadSettings,
		completionAudio,
		mediaSettings,
		mirrors,
		bookId = null,
		volumeId = null
	}: {
		uploadSettings: {
			imageMaxBytes: number;
			audioMaxBytes: number;
			videoMaxBytes: number;
			documentMaxBytes: number;
		};
		completionAudio: { enabled: boolean; url: string };
		mediaSettings: { mediaProxyEnabled: boolean };
		mirrors: SiteMirror[];
		bookId?: string | null;
		volumeId?: string | null;
	} = $props();

	// <details> keeps its open state only in the DOM; a settings save re-renders
	// the page and used to collapse the whole "Медиа и загрузки" block. The state
	// is mirrored to sessionStorage so it also survives a full remount.
	const MEDIA_SECTION_KEY = 'hedgehog:admin-content-media-open';
	let mediaSectionOpen = $state(false);
	let mediaSectionRestored = false;
	onMount(() => {
		try {
			mediaSectionOpen = sessionStorage.getItem(MEDIA_SECTION_KEY) === '1';
		} catch {
			// Storage can be unavailable.
		}
		mediaSectionRestored = true;
	});
	$effect(() => {
		if (!mediaSectionRestored || typeof sessionStorage === 'undefined') return;
		try {
			sessionStorage.setItem(MEDIA_SECTION_KEY, mediaSectionOpen ? '1' : '0');
		} catch {
			// Storage can be unavailable.
		}
	});
</script>

<details bind:open={mediaSectionOpen} class="rounded-xl border border-border/60 bg-card">
	<summary class="flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-semibold">
		<Upload class="h-4 w-4 text-primary" />
		{adminStrings.contentMediaAndUploads}
	</summary>
	<div class="space-y-6 border-t border-border/50 p-4">
		<ContentUploadLimitsForm
			imageMaxBytes={uploadSettings.imageMaxBytes}
			audioMaxBytes={uploadSettings.audioMaxBytes}
			videoMaxBytes={uploadSettings.videoMaxBytes}
			documentMaxBytes={uploadSettings.documentMaxBytes}
		/>
		<ContentCompletionAudioForm
			enabled={completionAudio.enabled}
			url={completionAudio.url}
			{bookId}
			{volumeId}
		/>
		<ContentMirrorSettingsForm {mirrors} mediaProxyEnabled={mediaSettings.mediaProxyEnabled} />
	</div>
</details>
