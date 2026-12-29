<script lang="ts">
	import { Trash2 } from '@lucide/svelte';

	interface Props {
		emoji: string;
		busy: boolean;
		onremove: (emoji: string) => void;
	}

	let { emoji, busy, onremove }: Props = $props();
</script>

<span
	class="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/40 py-0.5 pr-1 pl-2 text-base"
>
	{emoji}
	<button
		type="button"
		class="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
		onclick={() => onremove(emoji)}
		disabled={busy}
		aria-label="Удалить эмодзи {emoji}"><Trash2 class="h-3 w-3" /></button
	>
</span>
