<script lang="ts">
	import type { BroadcastSticker } from '$lib/entities/broadcast';
	import BroadcastStickerMedia from '../BroadcastStickerMedia.svelte';

	interface Props {
		sticker: BroadcastSticker;
		packTitle: string;
		disabled?: boolean;
		onPick: (id: string) => void;
	}

	let { sticker, packTitle, disabled = false, onPick }: Props = $props();
</script>

<button
	type="button"
	class="flex h-16 items-center justify-center rounded-lg transition hover:bg-muted disabled:opacity-50"
	onclick={() => onPick(sticker.id)}
	{disabled}
	aria-label="Стикер «{packTitle}»"
	><BroadcastStickerMedia
		mediaUrl={sticker.mediaUrl}
		mediaType={sticker.mediaType}
		alt={packTitle}
		class="h-16 w-16 object-contain"
	/>
</button>
