<script lang="ts">
	import type { Component } from 'svelte';
	import { resolve } from '$app/paths';
	import { BookOpen, Crown, Disc3, Heart, Image as ImageIcon, Layers, Users } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { buildHomeStats, type AdminHomeCounts, type HomeStatKey } from './home-view';

	const ICONS: Record<HomeStatKey, Component> = {
		books: BookOpen,
		volumes: Layers,
		chapters: Disc3,
		illustrations: ImageIcon,
		likes: Heart,
		listeners: Users,
		subscribers: Crown
	};

	const LINKS: Record<HomeStatKey, string> = {
		books: resolve('/admin/content'),
		volumes: resolve('/admin/content') + '?tab=volume',
		chapters: resolve('/admin/content') + '?tab=chapters',
		illustrations: resolve('/admin/media'),
		likes: resolve('/admin/analytics'),
		listeners: resolve('/admin/users'),
		subscribers: resolve('/admin/users')
	};

	let { counts }: { counts: AdminHomeCounts } = $props();

	const stats = $derived(buildHomeStats(counts));
</script>

<div class="flex flex-wrap gap-3">
	{#each stats as stat (stat.key)}
		{@const Icon = ICONS[stat.key]}
		<Button
			href={LINKS[stat.key]}
			variant="ghost"
			class="block h-auto min-w-0 grow basis-36 p-0 text-left hover:bg-transparent sm:basis-56"
		>
			<Card class="h-full border-border/50 transition hover:border-primary/40">
				<CardContent class="p-3">
					<div class="flex items-center justify-between gap-2">
						<p class="truncate text-xs font-medium text-muted-foreground">{stat.label}</p>
						<div class="shrink-0 rounded-lg bg-primary/10 p-1.5 text-primary">
							<Icon class="h-3.5 w-3.5" />
						</div>
					</div>
					<p class="mt-1.5 text-xl font-bold tracking-tight">{stat.count}</p>
					<p class="mt-0.5 truncate text-xs text-muted-foreground">{stat.subtext}</p>
				</CardContent>
			</Card>
		</Button>
	{/each}
</div>
