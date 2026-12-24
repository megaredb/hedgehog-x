<script lang="ts">
	import { Clapperboard, Smile, Sticker } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import type { BroadcastGifPack, BroadcastStickerPack } from '$lib/entities/broadcast';
	import EmojiPickerEmojiTab from './chat-parts/EmojiPickerEmojiTab.svelte';
	import EmojiPickerGifTab from './chat-parts/EmojiPickerGifTab.svelte';
	import EmojiPickerSearch from './chat-parts/EmojiPickerSearch.svelte';
	import EmojiPickerStickerTab from './chat-parts/EmojiPickerStickerTab.svelte';
	import {
		EMOJI_PICKER_TABS,
		EMOJI_PICKER_TAB_LABELS,
		emojiPickerDialogLabel,
		type EmojiPickerTab
	} from './chat-parts/emojiPickerData';

	interface Props {
		onPick: (emoji: string) => void;
		onClose: () => void;
		recentEmojis?: string[];
		stickerPacks?: BroadcastStickerPack[];
		gifPacks?: BroadcastGifPack[];
		onSendSticker?: (id: string) => void | Promise<boolean | void>;
		onSendGif?: (id: string) => void | Promise<boolean | void>;
		recentStickerIds?: string[];
		recentGifIds?: string[];
		inline?: boolean;
	}

	let {
		onPick,
		onClose,
		recentEmojis = [],
		stickerPacks = [],
		gifPacks = [],
		onSendSticker,
		onSendGif,
		recentStickerIds = [],
		recentGifIds = [],
		inline = false
	}: Props = $props();

	let query = $state('');
	let activeGroup = $state('faces');
	let activeTab = $state<EmojiPickerTab>('emoji');
	let activeStickerPackId = $state<string | null>(null);
	let activeGifPackId = $state<string | null>(null);
	let sendingAssetId = $state<string | null>(null);
	let assetError = $state('');
	let inputEl = $state<HTMLInputElement | null>(null);

	const TAB_STORAGE_KEY = 'hedgehog:broadcast:picker-tab';

	onMount(() => {
		try {
			const saved = localStorage.getItem(TAB_STORAGE_KEY);
			if (saved === 'emoji' || saved === 'stickers' || saved === 'gifs') {
				activeTab = saved;
				activeStickerPackId = saved === 'stickers' ? (stickerPacks[0]?.id ?? null) : null;
				activeGifPackId = saved === 'gifs' ? (gifPacks[0]?.id ?? null) : null;
			}
		} catch {
			// Tab persistence is optional.
		}
		if (!inline) void inputEl?.focus();
	});

	function pick(emoji: string) {
		onPick(emoji);
	}

	function selectTab(tab: EmojiPickerTab) {
		activeTab = tab;
		try {
			localStorage.setItem(TAB_STORAGE_KEY, tab);
		} catch {
			// Tab persistence is optional.
		}
		query = '';
		assetError = '';
		activeStickerPackId = tab === 'stickers' ? (stickerPacks[0]?.id ?? null) : null;
		activeGifPackId = tab === 'gifs' ? (gifPacks[0]?.id ?? null) : null;
	}

	async function sendSticker(id: string) {
		if (sendingAssetId) return;
		sendingAssetId = id;
		assetError = '';
		try {
			const ok = await onSendSticker?.(id);
			if (ok === false) assetError = 'Не удалось отправить стикер';
			else onClose();
		} finally {
			sendingAssetId = null;
		}
	}

	async function sendGif(id: string) {
		if (sendingAssetId) return;
		sendingAssetId = id;
		assetError = '';
		try {
			const ok = await onSendGif?.(id);
			if (ok === false) assetError = 'Не удалось отправить GIF';
			else onClose();
		} finally {
			sendingAssetId = null;
		}
	}
</script>

<div
	class={inline
		? 'flex min-h-0 flex-1 flex-col p-3 text-popover-foreground'
		: 'w-80 rounded-xl border border-border/70 bg-popover p-2 text-popover-foreground shadow-2xl'}
	role="dialog"
	aria-label={emojiPickerDialogLabel(activeTab)}
>
	<EmojiPickerSearch bind:query bind:inputEl tab={activeTab} {onClose} />
	{#if activeTab === 'emoji'}
		<EmojiPickerEmojiTab {query} {recentEmojis} bind:activeGroup {inline} onPick={pick} />
	{:else if activeTab === 'stickers'}
		<EmojiPickerStickerTab
			{query}
			{stickerPacks}
			{recentStickerIds}
			sending={sendingAssetId !== null}
			{assetError}
			bind:activePackId={activeStickerPackId}
			{inline}
			onSend={(id) => void sendSticker(id)}
		/>
	{:else}
		<EmojiPickerGifTab
			{query}
			{gifPacks}
			{recentGifIds}
			sending={sendingAssetId !== null}
			{assetError}
			bind:activePackId={activeGifPackId}
			{inline}
			onSend={(id) => void sendGif(id)}
		/>
	{/if}
	<div
		class="mt-2 flex items-center gap-1 border-t border-border/50 pt-1.5 {inline ? 'shrink-0' : ''}"
	>
		{#each EMOJI_PICKER_TABS as tab (tab)}
			<button
				type="button"
				class="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg text-[11px] font-medium transition {activeTab ===
				tab
					? 'bg-muted text-foreground'
					: 'text-muted-foreground hover:bg-muted/60'}"
				onclick={() => selectTab(tab)}
				aria-pressed={activeTab === tab}
				data-tab={tab}
				>{#if tab === 'emoji'}<Smile class="h-3.5 w-3.5" />{:else if tab === 'stickers'}<Sticker
						class="h-3.5 w-3.5"
					/>{:else}<Clapperboard class="h-3.5 w-3.5" />{/if}
				{EMOJI_PICKER_TAB_LABELS[tab]}</button
			>
		{/each}
	</div>
</div>
