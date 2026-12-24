<script lang="ts">
	import TgsSticker from '$lib/features/broadcasts/ui/TgsSticker.svelte';
	import type { BroadcastStickerMediaType } from '$lib/entities/broadcast';

	let {
		mediaUrl,
		mediaType,
		alt = 'Стикер',
		class: className = 'h-28 w-28 object-contain'
	}: {
		mediaUrl: string;
		mediaType: BroadcastStickerMediaType;
		alt?: string;
		class?: string;
	} = $props();
</script>

{#if mediaType === 'tgs'}
	<TgsSticker src={mediaUrl} class={className} label={alt} />
{:else if mediaType === 'webm'}
	<video src={mediaUrl} class={className} autoplay loop muted playsinline aria-label={alt}></video>
{:else}
	<img src={mediaUrl} {alt} class={className} loading="lazy" draggable="false" />
{/if}
