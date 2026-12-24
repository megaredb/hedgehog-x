<script lang="ts">
	import { WifiOff } from '@lucide/svelte';
	import type { RouteErrorView } from './error-state';

	let { view }: { view: RouteErrorView } = $props();
</script>

{#if view.kind === 'offline'}
	<div
		class="mb-4 flex size-14 items-center justify-center rounded-2xl border border-border/60 bg-muted/50 text-muted-foreground"
		aria-hidden="true"
	>
		<WifiOff class="size-7" />
	</div>
{/if}
<p class="text-sm font-semibold tracking-widest text-muted-foreground">{view.badge}</p>
<h1 class="mt-3 text-3xl font-bold tracking-tight">{view.heading}</h1>
<p class="mt-3 max-w-md text-muted-foreground">{view.description}</p>
