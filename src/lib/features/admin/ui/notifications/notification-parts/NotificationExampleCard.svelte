<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';

	let {
		title,
		icon: Icon,
		iconClass = 'text-primary',
		children
	}: {
		title: string;
		icon: Component<{ class?: string }>;
		iconClass?: string;
		children: Snippet;
	} = $props();
</script>

<Card>
	<CardHeader>
		<CardTitle class="flex items-center gap-2 text-sm">
			<Icon class="h-4 w-4 {iconClass}" />
			{title}
		</CardTitle>
	</CardHeader>
	<CardContent class="space-y-3">
		{@render children()}
	</CardContent>
</Card>
