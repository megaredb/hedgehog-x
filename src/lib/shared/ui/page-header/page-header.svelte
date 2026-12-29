<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { cn } from '$lib/shared/lib/cn';

	interface Props {
		title: string;
		icon?: Component;
		class?: string;
		actionsClass?: string;
		children?: Snippet;
	}

	let { title, icon: Icon, class: className = '', actionsClass = '', children }: Props = $props();
</script>

<header
	data-slot="page-header"
	class={cn('flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between', className)}
>
	<div class="flex min-w-0 items-center gap-2">
		{#if Icon}
			<Icon class="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
		{/if}
		<h1 class="text-2xl font-bold tracking-tight">{title}</h1>
	</div>
	{#if children}
		<div class={cn('flex shrink-0 flex-wrap items-center gap-2', actionsClass)}>
			{@render children()}
		</div>
	{/if}
</header>
