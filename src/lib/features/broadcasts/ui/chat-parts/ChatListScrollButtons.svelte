<script lang="ts">
	import { ChevronDown } from '@lucide/svelte';

	interface Props {
		mentionCount: number;
		awayFromBottom: boolean;
		onNextMention: () => void;
		onJumpToBottom: () => void;
	}

	let { mentionCount, awayFromBottom, onNextMention, onJumpToBottom }: Props = $props();
</script>

<div class="pointer-events-none absolute right-3 bottom-3 z-20 flex flex-col gap-2">
	{#if mentionCount > 0}
		<button
			type="button"
			class="pointer-events-auto relative flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-card/95 text-base font-semibold text-foreground shadow-lg backdrop-blur transition hover:bg-muted"
			onclick={onNextMention}
			aria-label="Перейти к следующему упоминанию"
			>@<span
				class="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white"
				>{mentionCount}</span
			>
		</button>
	{/if}
	{#if awayFromBottom}
		<button
			type="button"
			class="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-card/95 text-foreground shadow-lg backdrop-blur transition hover:bg-muted"
			onclick={onJumpToBottom}
			aria-label="Перейти в конец чата"><ChevronDown class="h-4 w-4" /></button
		>
	{/if}
</div>
