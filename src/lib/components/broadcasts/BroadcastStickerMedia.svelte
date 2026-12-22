<script lang="ts">
	import TgsSticker from './TgsSticker.svelte';
	import type { BroadcastStickerMediaType } from '$lib/broadcasts/chat-assets';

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
{:else}
	<img src={mediaUrl} {alt} class={className} loading="lazy" draggable="false" />
{/if}
