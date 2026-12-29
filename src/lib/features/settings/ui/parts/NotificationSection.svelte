<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		description?: string;
		children: Snippet;
	}

	let { title, description, children }: Props = $props();
</script>

<Card class="gap-0 p-0">
	<div class="border-b border-border/50 px-5 py-4 sm:px-6">
		<h2 class="text-base font-semibold">{title}</h2>
		{#if description}
			<p class="mt-1 text-xs text-muted-foreground">{description}</p>
		{/if}
	</div>
	{@render children()}
</Card>
