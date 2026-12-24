<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { FolderOpen, X } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Label } from '$lib/shared/ui/label';
	import MediaLightbox from '$lib/features/admin/ui/content/MediaLightbox.svelte';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import { adminStrings } from '$lib/shared/constants';
	import {
		MediaFieldPreview,
		mediaFieldFileName,
		mediaFieldMeta,
		type MediaAspect,
		type MediaKind
	} from './media-parts';
	import type { Snippet } from 'svelte';

	interface Props {
		kind: MediaKind;
		urlField: string;
		value?: string | null;
		blurhash?: string | null;
		label: string;
		hint?: string;
		aspect?: MediaAspect;
		defaultFolder?: string;
		bookId?: string | null;
		volumeId?: string | null;
		/** Optional custom preview; defaults to an image (blurhash) or video frame. */
		preview?: Snippet<
			[{ url: string; label: string; blurhash: string | null; aspect: MediaAspect }]
		>;
	}

	let {
		kind,
		urlField,
		value = $bindable(null),
		blurhash = null,
		label,
		hint = '',
		aspect = 'cover',
		defaultFolder = '',
		bookId = null,
		volumeId = null,
		preview
	}: Props = $props();

	let pickerOpen = $state(false);
	let lightboxOpen = $state(false);
	let hiddenInput = $state<HTMLInputElement | null>(null);
	let selectedUrl = $derived(value ?? '');

	const meta = $derived(mediaFieldMeta(kind));

	function notifyForm() {
		hiddenInput?.dispatchEvent(new Event('input', { bubbles: true }));
		hiddenInput?.dispatchEvent(new Event('change', { bubbles: true }));
	}

	function selectFile(file: MediaLibraryFile) {
		selectedUrl = file.url;
		value = file.url;
		notifyForm();
	}

	function clearSelection() {
		selectedUrl = '';
		value = null;
		notifyForm();
	}
</script>

<div class="space-y-2 rounded-lg border border-border/40 bg-muted/20 p-3">
	<div class="flex items-start gap-3">
		<MediaFieldPreview
			{kind}
			{aspect}
			url={selectedUrl}
			{label}
			{blurhash}
			openTitle={meta.openTitle}
			onOpen={() => (lightboxOpen = true)}
			{preview}
		/>
		<div class="min-w-0 flex-1 space-y-2">
			<Label class="text-xs font-semibold">{label}</Label>
			<div class="flex flex-wrap items-center gap-1.5">
				<Button
					type="button"
					size="sm"
					variant="outline"
					class="gap-1.5"
					onclick={() => (pickerOpen = true)}
				>
					<FolderOpen class="h-3.5 w-3.5" />
					{selectedUrl ? adminStrings.r2ReplaceBtn : adminStrings.r2SelectBtn}
				</Button>
				{#if selectedUrl}
					<Button
						type="button"
						size="icon-xs"
						variant="ghost"
						title={meta.removeTitle}
						aria-label={meta.removeTitle}
						onclick={clearSelection}
					>
						<X class="h-3.5 w-3.5" />
					</Button>
				{/if}
			</div>
			<p class="truncate text-[11px] text-muted-foreground">
				{selectedUrl ? mediaFieldFileName(selectedUrl) : hint || meta.emptyHint}
			</p>
			<input bind:this={hiddenInput} type="hidden" name={urlField} value={selectedUrl} />
		</div>
	</div>
</div>

<MediaLightbox bind:open={lightboxOpen} src={selectedUrl || null} title={label} {kind} />
<R2FilePicker
	bind:open={pickerOpen}
	type={kind}
	{defaultFolder}
	{bookId}
	{volumeId}
	onSelect={selectFile}
/>
