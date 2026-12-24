<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		active: boolean;
		onJump: () => void;
		children: Snippet;
	}

	let { title, active, onJump, children }: Props = $props();
</script>

<button
	type="button"
	class="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border transition {active
		? 'border-primary bg-primary/15'
		: 'border-border/60 hover:bg-muted'}"
	onclick={onJump}
	aria-label="Набор «{title}»"
	{title}
	aria-pressed={active}
>
	{@render children()}
</button>
