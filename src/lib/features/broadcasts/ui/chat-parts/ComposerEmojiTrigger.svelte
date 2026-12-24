<script lang="ts">
	import { Smile } from '@lucide/svelte';
	import type { BroadcastGifPack, BroadcastStickerPack } from '$lib/entities/broadcast';
	import BroadcastEmojiPicker from '../BroadcastEmojiPicker.svelte';

	interface Props {
		open?: boolean;
		wrapEl?: HTMLDivElement | null;
		disabled: boolean;
		expanded: boolean;
		onToggle: () => void;
		onPick: (emoji: string) => void;
		onClose: () => void;
		recentEmojis: string[];
		recentStickerIds: string[];
		recentGifIds: string[];
		stickerPacks: BroadcastStickerPack[];
		gifPacks: BroadcastGifPack[];
		onSendSticker?: (id: string) => void | Promise<boolean | void>;
		onSendGif?: (id: string) => void | Promise<boolean | void>;
	}

	let {
		open = $bindable(false),
		wrapEl = $bindable(null),
		disabled,
		expanded,
		onToggle,
		onPick,
		onClose,
		recentEmojis,
		recentStickerIds,
		recentGifIds,
		stickerPacks,
		gifPacks,
		onSendSticker,
		onSendGif
	}: Props = $props();
</script>

<div bind:this={wrapEl} class="relative shrink-0">
	<button
		type="button"
		{disabled}
		class="flex h-9 w-9 items-center justify-center rounded-md border border-input bg-transparent text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
		onclick={onToggle}
		aria-label="Эмодзи"
		aria-expanded={expanded}><Smile class="h-4 w-4" /></button
	>
	{#if open}
		<div class="absolute right-0 bottom-full z-50 mb-2">
			<BroadcastEmojiPicker
				{onPick}
				{onClose}
				{recentEmojis}
				{recentStickerIds}
				{recentGifIds}
				{stickerPacks}
				{gifPacks}
				{onSendSticker}
				{onSendGif}
			/>
		</div>
	{/if}
</div>
