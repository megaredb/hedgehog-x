<script lang="ts">
	import { Clapperboard, Smile, Sticker, X } from '@lucide/svelte';
	import { emojiPickerSearchPlaceholder, type EmojiPickerTab } from './emojiPickerData';

	interface Props {
		query?: string;
		tab: EmojiPickerTab;
		inputEl?: HTMLInputElement | null;
		onClose: () => void;
	}

	let { query = $bindable(''), tab, inputEl = $bindable(null), onClose }: Props = $props();
</script>

<div class="mb-2 flex items-center gap-1.5">
	{#if tab === 'emoji'}<Smile
			class="h-4 w-4 shrink-0 text-muted-foreground"
		/>{:else if tab === 'stickers'}<Sticker
			class="h-4 w-4 shrink-0 text-muted-foreground"
		/>{:else}<Clapperboard class="h-4 w-4 shrink-0 text-muted-foreground" />{/if}
	<input
		bind:this={inputEl}
		bind:value={query}
		type="search"
		placeholder={emojiPickerSearchPlaceholder(tab)}
		class="h-8 min-w-0 flex-1 rounded-lg bg-muted/70 px-2 text-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
		aria-label={emojiPickerSearchPlaceholder(tab)}
	/>
	<button
		type="button"
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
		onclick={onClose}
		aria-label="Закрыть выбор эмодзи"><X class="h-3.5 w-3.5" /></button
	>
</div>
