<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Expand, Image as ImageIcon, Video } from '@lucide/svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { cn } from '$lib/shared/lib/utils';
	import { mediaFieldPreviewClass, type MediaAspect, type MediaKind } from './media-field';

	interface Props {
		kind: MediaKind;
		aspect: MediaAspect;
		url: string;
		label: string;
		blurhash: string | null;
		openTitle: string;
		onOpen: () => void;
		/** Optional custom preview; defaults to an image (blurhash) or video frame. */
		preview?: Snippet<
			[{ url: string; label: string; blurhash: string | null; aspect: MediaAspect }]
		>;
	}

	let { kind, aspect, url, label, blurhash, openTitle, onOpen, preview }: Props = $props();
</script>

<div
	class={cn(
		'flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/50 bg-muted/40',
		mediaFieldPreviewClass(kind, aspect)
	)}
>
	{#if url}
		<button
			type="button"
			class="group relative h-full w-full cursor-zoom-in"
			title={openTitle}
			onclick={onOpen}
		>
			{#if preview}
				{@render preview({ url, label, blurhash, aspect })}
			{:else if kind === 'video'}
				<video src={url} class="h-full w-full object-cover" muted playsinline preload="metadata"
				></video>
			{:else}
				<BlurhashImage
					src={url}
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
	{:else if kind === 'video'}
		<Video class="h-5 w-5 text-muted-foreground" />
	{:else}
		<ImageIcon class="h-5 w-5 text-muted-foreground" />
	{/if}
</div>
