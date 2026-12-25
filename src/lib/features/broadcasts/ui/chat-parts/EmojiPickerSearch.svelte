<script lang="ts">
	import { Clapperboard, Smile, Sticker, X } from '@lucide/svelte';
	import { Search } from '$lib/shared/ui/search';
	import { emojiPickerSearchPlaceholder, type EmojiPickerTab } from './emojiPickerData';

	interface Props {
		query?: string;
		tab: EmojiPickerTab;
		inputEl?: HTMLInputElement | null;
		onClose: () => void;
	}

	let { query = $bindable(''), tab, inputEl = $bindable(null), onClose }: Props = $props();
	const icon = $derived(tab === 'emoji' ? Smile : tab === 'stickers' ? Sticker : Clapperboard);
</script>

<div class="mb-2 flex items-center gap-1.5">
	<Search
		bind:value={query}
		bind:inputEl
		{icon}
		placeholder={emojiPickerSearchPlaceholder(tab)}
		ariaLabel={emojiPickerSearchPlaceholder(tab)}
		class="min-w-0 flex-1"
		inputClass="text-xs"
		clearable={false}
	/>
	<button
		type="button"
		class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
		onclick={onClose}
		aria-label="Закрыть выбор эмодзи"><X class="h-3.5 w-3.5" /></button
	>
</div>
