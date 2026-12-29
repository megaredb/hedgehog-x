<script lang="ts">
	import { ArrowDown, ArrowUp } from '@lucide/svelte';

	interface Props {
		direction: 'up' | 'down';
		label: string;
		disabled?: boolean;
		onclick: () => void;
	}

	let { direction, label, disabled = false, onclick }: Props = $props();
</script>

<button
	type="button"
	class="grid h-4 w-5 place-items-center rounded text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
	{disabled}
	{onclick}
	aria-label={label}
	title={label}
>
	{#if direction === 'up'}<ArrowUp class="h-3 w-3" />{:else}<ArrowDown class="h-3 w-3" />{/if}
</button>
