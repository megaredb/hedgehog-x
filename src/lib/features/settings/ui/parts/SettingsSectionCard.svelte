<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';

	interface Props {
		title: string;
		description: string;
		icon: Component<{ class?: string }>;
		active?: boolean;
		id?: string;
		headerAction?: Snippet;
		contentClass?: string;
		children: Snippet;
	}

	let {
		title,
		description,
		icon: Icon,
		active = true,
		id,
		headerAction,
		contentClass = 'space-y-6 pt-2',
		children
	}: Props = $props();
</script>

<Card {id} class="border-border/60 shadow-xs {active ? '' : 'hidden'}">
	<CardHeader class="pb-4">
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-2.5">
				<div class="rounded-lg bg-primary/10 p-2 text-primary">
					<Icon class="size-5" />
				</div>
				<div>
					<CardTitle class="text-lg">{title}</CardTitle>
					<CardDescription>{description}</CardDescription>
				</div>
			</div>
			{#if headerAction}
				{@render headerAction()}
			{/if}
		</div>
	</CardHeader>
	<CardContent class={contentClass}>
		{@render children()}
	</CardContent>
</Card>
