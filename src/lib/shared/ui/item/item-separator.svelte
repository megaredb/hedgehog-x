<script lang="ts">
	import { Separator } from '$lib/shared/ui/separator/index.js';
	import { cn } from '$lib/shared/lib/cn';
	import type { ComponentProps } from 'svelte';

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: ComponentProps<typeof Separator> = $props();
</script>

<Separator
	bind:ref
	data-slot="item-separator"
	orientation="horizontal"
	class={cn('my-2', className)}
	{...restProps}
/>
