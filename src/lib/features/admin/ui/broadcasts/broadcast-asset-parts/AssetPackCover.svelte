<script lang="ts">
	import type { BroadcastStickerMediaType } from '$lib/entities/broadcast';
	import BroadcastStickerMedia from '$lib/features/broadcasts/ui/BroadcastStickerMedia.svelte';
	import { Clapperboard, Sticker } from '@lucide/svelte';

	interface Props {
		kind: 'sticker' | 'gif';
		mediaUrl?: string | null;
		mediaType?: BroadcastStickerMediaType;
		alt?: string;
		size?: 'sm' | 'lg';
	}

	let { kind, mediaUrl = null, mediaType, alt = '', size = 'sm' }: Props = $props();

	const boxClass = $derived(
		size === 'sm'
			? 'flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted'
			: 'flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/50 bg-muted'
	);
	const mediaClass = $derived(
		size === 'sm'
			? kind === 'sticker'
				? 'h-9 w-9 object-contain'
				: 'h-9 w-9 object-cover'
			: kind === 'sticker'
				? 'h-14 w-14 object-contain'
				: 'h-14 w-14 object-cover'
	);
	const iconClass = $derived(
		size === 'sm' ? 'h-4 w-4 text-muted-foreground' : 'h-6 w-6 text-muted-foreground'
	);
</script>

<span class={boxClass}>
	{#if mediaUrl}
		{#if kind === 'sticker'}
			<BroadcastStickerMedia {mediaUrl} mediaType={mediaType ?? 'webp'} {alt} class={mediaClass} />
		{:else}
			<video src={mediaUrl} class={mediaClass} autoplay loop muted playsinline></video>
		{/if}
	{:else if kind === 'sticker'}
		<Sticker class={iconClass} />
	{:else}
		<Clapperboard class={iconClass} />
	{/if}
</span>
