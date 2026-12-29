<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '$lib/shared/lib/cn';

	let {
		class: className = '',
		children,
		...rest
	}: HTMLAttributes<HTMLDivElement> & { children: Snippet } = $props();
</script>

<div
	class={cn('rounded-xl border border-border bg-background/95 shadow-lg backdrop-blur', className)}
	{...rest}
>
	{@render children()}
</div>
