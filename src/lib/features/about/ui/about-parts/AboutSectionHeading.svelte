<script lang="ts">
	import type { Component } from 'svelte';

	let { icon: Icon, heading }: { icon: Component<{ class?: string }>; heading: string } = $props();
</script>

<div class="flex items-center gap-2 border-b border-border/40 pb-2">
	<Icon class="h-5 w-5 text-primary" />
	<h2 class="text-xl font-bold tracking-tight text-foreground">{heading}</h2>
</div>
