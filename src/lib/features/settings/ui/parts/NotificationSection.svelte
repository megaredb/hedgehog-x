<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		description?: string;
		children: Snippet;
	}

	let { title, description, children }: Props = $props();
</script>

<section class="overflow-hidden rounded-2xl border border-border/60 bg-card/60">
	<div class="border-b border-border/50 px-5 py-4 sm:px-6">
		<h2 class="text-base font-semibold">{title}</h2>
		{#if description}
			<p class="mt-1 text-xs text-muted-foreground">{description}</p>
		{/if}
	</div>
	{@render children()}
</section>
