<script lang="ts">
	import type { EmojiPickerTab } from '$lib/features/broadcasts/ui/chat-parts/emojiPickerData';
	import EmojiPickerEmojiTab from '$lib/features/broadcasts/ui/chat-parts/EmojiPickerEmojiTab.svelte';
	import EmojiPickerGifTab from '$lib/features/broadcasts/ui/chat-parts/EmojiPickerGifTab.svelte';
	import EmojiPickerSearch from '$lib/features/broadcasts/ui/chat-parts/EmojiPickerSearch.svelte';
	import EmojiPickerStickerTab from '$lib/features/broadcasts/ui/chat-parts/EmojiPickerStickerTab.svelte';
	import { GIF_PACKS, RECENT_EMOJIS, STICKER_PACKS } from './fixtures';

	type PickerPartState =
		| 'emoji'
		| 'emoji-search'
		| 'stickers'
		| 'stickers-search'
		| 'stickers-empty'
		| 'gifs'
		| 'gifs-search';

	let { variant }: { variant: PickerPartState } = $props();

	const tab = $derived<EmojiPickerTab>(
		variant.startsWith('stickers') ? 'stickers' : variant.startsWith('gifs') ? 'gifs' : 'emoji'
	);
	const query = $derived(
		variant === 'emoji-search'
			? 'кофе'
			: variant === 'stickers-search'
				? 'ёж'
				: variant === 'gifs-search'
					? 'аплод'
					: ''
	);
	const stickerPacks = $derived(variant === 'stickers-empty' ? [] : STICKER_PACKS);
	const recentStickerIds = $derived(variant === 'stickers' ? ['sticker-2'] : []);
	const recentGifIds = $derived(variant === 'gifs' ? ['gif-1'] : []);

	let activeGroup = $state('faces');
	let activeStickerPackId = $state<string | null>('pack-1');
	let activeGifPackId = $state<string | null>('gif-pack-1');
</script>

<div
	class="flex h-[400px] w-[340px] flex-col rounded-xl border border-border/50 bg-popover p-2 text-popover-foreground"
	data-picker-part={variant}
>
	<EmojiPickerSearch {tab} {query} onClose={() => {}} />
	{#if tab === 'emoji'}
		<EmojiPickerEmojiTab
			{query}
			recentEmojis={RECENT_EMOJIS}
			bind:activeGroup
			inline
			onPick={() => {}}
		/>
	{:else if tab === 'stickers'}
		<EmojiPickerStickerTab
			{query}
			{stickerPacks}
			{recentStickerIds}
			sending={false}
			assetError=""
			bind:activePackId={activeStickerPackId}
			inline
			onSend={() => {}}
		/>
	{:else}
		<EmojiPickerGifTab
			{query}
			gifPacks={GIF_PACKS}
			{recentGifIds}
			sending={false}
			assetError=""
			bind:activePackId={activeGifPackId}
			inline
			onSend={() => {}}
		/>
	{/if}
</div>
