<script lang="ts">
	import type { Component } from 'svelte';
	import { resolve } from '$app/paths';
	import { BookOpen, Disc3, Image as ImageIcon, Layers, Plus } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { HOME_QUICK_ACTIONS, type HomeQuickActionKey } from './home-view';

	const ICONS: Record<HomeQuickActionKey, Component> = {
		book: BookOpen,
		volume: Layers,
		chapter: Disc3,
		illustration: ImageIcon
	};

	const HREFS: Record<HomeQuickActionKey, string> = {
		book: resolve('/admin/content') + '?new=book',
		volume: resolve('/admin/content') + '?new=volume',
		chapter: resolve('/admin/content') + '?new=chapter',
		illustration: resolve('/admin/content') + '?new=illustration'
	};
</script>

<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
	{#each HOME_QUICK_ACTIONS as action (action.key)}
		{@const Icon = ICONS[action.key]}
		<Card class="border-border/50 bg-card/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					<Icon class="h-4 w-4 text-primary" />
					{action.title}
				</CardTitle>
				<CardDescription class="text-xs">{action.description}</CardDescription>
			</CardHeader>
			<CardContent>
				<Button href={HREFS[action.key]} size="sm" class="w-full gap-1.5">
					<Plus class="h-4 w-4" />
					{action.buttonLabel}
				</Button>
			</CardContent>
		</Card>
	{/each}
</div>
