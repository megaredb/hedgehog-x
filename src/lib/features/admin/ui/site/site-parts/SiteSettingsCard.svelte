<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import AutosaveStatusPill from '$lib/features/admin/ui/AutosaveStatusPill.svelte';
	import type { AutosaveStatus } from '$lib/shared/lib/actions/autosave';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';

	let {
		title,
		description,
		icon,
		status,
		headerExtra,
		children
	}: {
		title: string;
		description?: string;
		icon?: Component<{ class?: string }>;
		status?: AutosaveStatus;
		headerExtra?: Snippet;
		children: Snippet;
	} = $props();
</script>

<Card class="border-border/60">
	<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
		<div>
			<CardTitle class="flex items-center gap-2 text-base">
				{#if icon}
					{@const Icon = icon}
					<Icon class="h-4 w-4 text-primary" />
				{/if}
				{title}
			</CardTitle>
			{#if description}
				<CardDescription class="mt-1 text-xs">{description}</CardDescription>
			{/if}
		</div>
		{#if status !== undefined}
			<AutosaveStatusPill {status} />
		{/if}
		{@render headerExtra?.()}
	</CardHeader>
	<CardContent>{@render children()}</CardContent>
</Card>
