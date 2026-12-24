<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { commentsEdgeMargin } from './telegramComments';

	let {
		icon: Icon,
		title,
		description,
		edgeToEdge = false,
		actions
	}: {
		icon: Component<{ class?: string }>;
		title: string;
		description: string;
		edgeToEdge?: boolean;
		actions?: Snippet;
	} = $props();
</script>

<div
	class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-muted/20 p-8 text-center {commentsEdgeMargin(
		edgeToEdge
	)}"
>
	<Icon class="mb-3 h-8 w-8 text-muted-foreground/60" />
	<h3 class="font-semibold text-foreground">{title}</h3>
	<p class="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
	{@render actions?.()}
</div>
