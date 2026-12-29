<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import type { DiscordStatus, TelegramStatus } from '$lib/server/integrations/status';
	import { CheckCircle2, ExternalLink, ShieldCheck } from '@lucide/svelte';
	import { boostyChecklist, type IntegrationsConfig } from './admin-user-integrations';

	let {
		config,
		telegram,
		discord
	}: {
		config: IntegrationsConfig;
		telegram: TelegramStatus;
		discord: DiscordStatus;
	} = $props();

	const checklist = $derived(boostyChecklist({ config, telegram, discord }));
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<ShieldCheck class="h-4 w-4 text-orange-500" />Boosty
		</CardTitle>
	</CardHeader>
	<CardContent class="space-y-3 text-sm">
		<div
			class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-orange-500/20 bg-orange-500/5 p-3"
		>
			<div>
				<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
					{adminStrings.integrationsAuthorAccountLabel}
				</p>
				<p class="mt-0.5 font-semibold">{config.boostyBlogName}</p>
				<button
					type="button"
					class="text-left text-xs text-muted-foreground hover:text-foreground"
					onclick={() => window.open(config.boostyBlogUrl, '_blank', 'noopener,noreferrer')}
					>{config.boostyBlogUrl}</button
				>
			</div>
			<Badge variant={config.boostyConfigured ? 'default' : 'outline'} class="text-[10px]">
				{config.boostyConfigured
					? adminStrings.integrationsBoostyConfigured
					: adminStrings.integrationsBoostyNotConfigured}
			</Badge>
		</div>
		<p class="max-w-3xl text-muted-foreground">
			{adminStrings.integrationsBoostyDescription}
		</p>
		<ul class="space-y-1.5">
			{#each checklist as item (item)}
				<li class="flex items-center gap-2 text-xs">
					<CheckCircle2 class="h-3.5 w-3.5 text-success-500" />{item}
				</li>
			{/each}
		</ul>
		<div class="flex flex-wrap gap-2">
			<Button
				href={config.boostyBlogUrl}
				target="_blank"
				rel="noreferrer"
				variant="outline"
				size="sm"
				class="gap-1"
				>{adminStrings.integrationsOpenBoosty}<ExternalLink class="h-3.5 w-3.5" /></Button
			>
			<Button
				href="https://boosty.to/boosty/posts/9b7e8eab-2a04-4fd9-a261-7e33f995f0ab"
				target="_blank"
				rel="noreferrer"
				size="sm"
				class="gap-1"
				>{adminStrings.integrationsBoostyGuide}<ExternalLink class="h-3.5 w-3.5" /></Button
			>
		</div>
	</CardContent>
</Card>
