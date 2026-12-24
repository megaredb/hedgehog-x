<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		selected = false,
		tone = 'primary',
		shape = 'icon',
		label,
		pressed,
		onclick,
		children
	}: {
		selected?: boolean;
		tone?: 'primary' | 'warning';
		shape?: 'icon' | 'chip';
		label: string;
		pressed?: boolean;
		onclick?: (event: MouseEvent) => void;
		children: Snippet;
	} = $props();

	const toneClass = $derived(
		!selected
			? 'border-border/60 bg-background hover:bg-muted'
			: tone === 'warning'
				? 'border-warning-500/40 bg-warning-500/10'
				: 'border-primary/40 bg-primary/10'
	);
	const textClass = $derived(
		shape === 'chip' ? (selected ? 'text-foreground' : 'text-muted-foreground') : ''
	);
</script>

<button
	type="button"
	class="flex h-8 items-center justify-center rounded-lg border transition {shape === 'chip'
		? 'gap-1 px-2 text-[11px] font-semibold'
		: 'w-8'} {toneClass} {textClass}"
	title={label}
	aria-label={label}
	aria-pressed={pressed}
	{onclick}
>
	{@render children()}
</button>
