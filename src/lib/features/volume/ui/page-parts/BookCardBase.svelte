<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes } from 'svelte/elements';
	import { cn } from '$lib/shared/lib/cn';

	type Props = HTMLAnchorAttributes & {
		preview?: boolean;
		children: Snippet;
	};

	let { href, preview = false, class: className, children, ...restProps }: Props = $props();

	const interactiveClass =
		'group relative overflow-hidden rounded-[1.25rem] border border-border/60 bg-card/50 text-card-foreground shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none';
	const previewClass =
		'pointer-events-none fixed z-[80] rounded-[1.25rem] border border-border/70 bg-popover p-4 text-left text-popover-foreground shadow-2xl ring-1 shadow-black/40 ring-white/5 sm:p-5';
</script>

<!-- Shared surface for catalog books, volume cards and their hover preview. -->
<svelte:element
	this={href ? 'a' : 'div'}
	{href}
	data-slot={preview ? 'book-card-preview' : 'book-card'}
	data-preview={preview || undefined}
	class={cn(preview ? previewClass : interactiveClass, className)}
	{...restProps}
>
	{@render children()}
</svelte:element>
