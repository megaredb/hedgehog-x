<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { Expand, FolderOpen, Image as ImageIcon, Video, X } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Label } from '$lib/shared/ui/label';
	import { cn } from '$lib/shared/lib/utils';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import MediaLightbox from '$lib/features/admin/ui/content/MediaLightbox.svelte';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import { adminStrings } from '$lib/shared/constants';
	import type { Snippet } from 'svelte';

	type MediaKind = 'image' | 'video';
	type MediaAspect = 'cover' | 'wide';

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

	const isVideo = $derived(kind === 'video');
	const openTitle = $derived(
		isVideo ? adminStrings.videoFieldOpenTitle : adminStrings.imageFieldOpenTitle
	);
	const removeTitle = $derived(
		isVideo ? adminStrings.videoFieldRemoveTitle : adminStrings.imageFieldRemoveTitle
	);
	const emptyHint = $derived(isVideo ? adminStrings.r2VideoHint : adminStrings.r2ImageHint);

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

	function fileLabel(url: string): string {
		if (!url) return '';
		try {
			const parsed = new URL(url, 'http://local');
			return decodeURIComponent(parsed.pathname.split('/').pop() ?? '') || url;
		} catch {
			return url;
		}
	}
</script>

<div class="space-y-2 rounded-lg border border-border/40 bg-muted/20 p-3">
	<div class="flex items-start gap-3">
		<div
			class={cn(
				'flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/50 bg-muted/40',
				kind === 'image' && aspect === 'cover' ? 'h-24 w-16' : 'h-24 w-32'
			)}
		>
			{#if selectedUrl}
				<button
					type="button"
					class="group relative h-full w-full cursor-zoom-in"
					title={openTitle}
					onclick={() => (lightboxOpen = true)}
				>
					{#if preview}
						{@render preview({ url: selectedUrl, label, blurhash, aspect })}
					{:else if isVideo}
						<video
							src={selectedUrl}
							class="h-full w-full object-cover"
							muted
							playsinline
							preload="metadata"
						></video>
					{:else}
						<BlurhashImage
							src={selectedUrl}
							{blurhash}
							alt={label}
							class="h-full w-full"
							imgClass={aspect === 'wide' ? 'object-contain' : undefined}
							loading="eager"
						/>
					{/if}
					<span
						class="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/25 group-hover:opacity-100"
					>
						<Expand class="h-4 w-4" />
					</span>
				</button>
			{:else if isVideo}
				<Video class="h-5 w-5 text-muted-foreground" />
			{:else}
				<ImageIcon class="h-5 w-5 text-muted-foreground" />
			{/if}
		</div>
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
						title={removeTitle}
						aria-label={removeTitle}
						onclick={clearSelection}
					>
						<X class="h-3.5 w-3.5" />
					</Button>
				{/if}
			</div>
			<p class="truncate text-[11px] text-muted-foreground">
				{selectedUrl ? fileLabel(selectedUrl) : hint || emptyHint}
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
