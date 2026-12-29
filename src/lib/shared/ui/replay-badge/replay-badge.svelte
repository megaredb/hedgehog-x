<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '$lib/shared/lib/cn';

	let {
		class: className,
		children,
		...restProps
	}: HTMLAttributes<HTMLSpanElement> & { children?: Snippet } = $props();
</script>

<span
	data-slot="replay-badge"
	class={cn(
		'inline-flex items-center gap-1 rounded-full border border-violet-400/30 bg-violet-400/10 px-2 py-1 text-[9px] font-bold tracking-widest text-violet-300',
		className
	)}
	{...restProps}
>
	replay
	{@render children?.()}
</span>
