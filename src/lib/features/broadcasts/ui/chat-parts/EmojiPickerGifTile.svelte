<script lang="ts">
	import type { BroadcastGif } from '$lib/entities/broadcast';

	interface Props {
		gif: BroadcastGif;
		disabled?: boolean;
		onPick: (id: string) => void;
	}

	let { gif, disabled = false, onPick }: Props = $props();
</script>

<button
	type="button"
	class="overflow-hidden rounded-lg border border-border/60 text-left transition hover:opacity-85 disabled:opacity-50"
	onclick={() => onPick(gif.id)}
	{disabled}
	aria-label="GIF «{gif.title}»"
>
	<video src={gif.mediaUrl} class="h-24 w-full object-cover" autoplay loop muted playsinline
	></video>
	<span class="block truncate px-1.5 py-1 text-[9px] text-muted-foreground">{gif.title}</span>
</button>
