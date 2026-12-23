<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$lib/shared/lib/cn';

	interface Props {
		class?: string;
		children?: Snippet;
		[key: string]: unknown;
	}

	let { class: className = '', children, ...rest }: Props = $props();
</script>

<div
	class={cn('w-full rounded-lg border bg-card p-1.5', className)}
	data-slot="audio-player"
	role="presentation"
	{...rest}
>
	{@render children?.()}
</div>
