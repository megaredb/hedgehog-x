<script lang="ts">
	import type { Component } from 'svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Card, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { ImageOff, Server, Smartphone } from '@lucide/svelte';
	import type { ErrorCounts } from './errors-view';

	interface ErrorCountCard {
		key: string;
		label: string;
		value: number;
		titleClass: string;
		icon?: Component;
		iconClass?: string;
	}

	let { counts }: { counts: ErrorCounts } = $props();

	const cards = $derived<ErrorCountCard[]>([
		{
			key: 'open',
			label: adminStrings.openErrorsCard,
			value: counts.open,
			titleClass: 'text-xl sm:text-2xl'
		},
		{
			key: 'server',
			label: adminStrings.serverOpenCard,
			value: counts.serverOpen,
			titleClass: 'flex items-center gap-2 text-xl sm:text-2xl',
			icon: Server,
			iconClass: 'text-primary'
		},
		{
			key: 'client',
			label: adminStrings.clientOpenCard,
			value: counts.clientOpen,
			titleClass: 'flex items-center gap-2 text-xl sm:text-2xl',
			icon: Smartphone,
			iconClass: 'text-warning-500'
		},
		{
			key: 'media',
			label: adminStrings.mediaOpenCard,
			value: counts.mediaOpen,
			titleClass: 'flex items-center gap-2 text-xl sm:text-2xl',
			icon: ImageOff,
			iconClass: 'text-rose-500'
		},
		{
			key: 'resolved',
			label: adminStrings.resolvedErrorsCard,
			value: counts.resolved,
			titleClass: 'text-xl text-success-600 sm:text-2xl dark:text-success-400'
		}
	]);
</script>

<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
	{#each cards as card (card.key)}
		{@const Icon = card.icon}
		<Card size="sm">
			<CardHeader class="px-3 py-2 sm:px-4 sm:py-3">
				<CardDescription class="text-xs sm:text-sm">{card.label}</CardDescription>
				<CardTitle class={card.titleClass}>
					{#if Icon}
						<Icon class="h-4 w-4 {card.iconClass}" />
					{/if}
					{card.value}
				</CardTitle>
			</CardHeader>
		</Card>
	{/each}
</div>
