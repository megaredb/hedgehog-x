<script lang="ts">
	interface Props {
		entries: string[];
		onPick: (emoji: string) => void;
		className?: string;
		slot?: string;
	}

	let { entries, onPick, className = '', slot }: Props = $props();
</script>

<div class="grid grid-cols-8 gap-0.5 {className}" data-slot={slot}>
	{#each entries as emoji (emoji)}
		<button
			type="button"
			class="flex h-8 items-center justify-center rounded-md text-lg transition hover:bg-muted"
			onclick={() => onPick(emoji)}
			aria-label={emoji}>{emoji}</button
		>
	{/each}
</div>
