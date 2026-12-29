<script lang="ts">
	import type { Snippet } from 'svelte';
	import { brandIconA11y } from './brand-icon-a11y';

	let {
		label,
		viewBox = '0 0 24 24',
		size = 20,
		decorative = false,
		class: className = '',
		children
	}: {
		label: string;
		viewBox?: string;
		size?: number;
		decorative?: boolean;
		class?: string;
		children: Snippet;
	} = $props();
</script>

<svg
	{viewBox}
	width={size}
	height={size}
	class={className}
	fill="currentColor"
	{...brandIconA11y(label, decorative)}
>
	{@render children()}
</svg>
