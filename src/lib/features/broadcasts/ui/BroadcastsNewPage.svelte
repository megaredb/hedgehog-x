<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { resolve } from '$app/paths';
	import { pageTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { ArrowLeft, Radio } from '@lucide/svelte';
	import BroadcastForm from '$lib/features/broadcasts/ui/BroadcastForm.svelte';
	import { Button } from '$lib/shared/ui/button';
	import type { BroadcastsNewPageData } from '$lib/server/broadcasts-new-page';

	let { data }: { data: BroadcastsNewPageData } = $props();
</script>

<svelte:head
	><title
		>{data.editing
			? pageTitle(strings.broadcasts.editPageTitle)
			: pageTitle(strings.broadcasts.newPageTitle)}</title
	><meta name="description" content={strings.broadcasts.newPageMetaDescription} /></svelte:head
>

<div class="layout-content max-w-3xl space-y-6 py-8 md:py-12">
	<a
		href={resolve('/broadcasts')}
		class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
	>
		<ArrowLeft class="h-3.5 w-3.5" />
		{strings.broadcasts.backToBroadcasts}
	</a>

	<header class="space-y-2">
		<div
			class="inline-flex items-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1 text-[11px] font-bold tracking-wide text-red-500 uppercase"
		>
			<Radio class="h-3.5 w-3.5" />
			{strings.broadcasts.communityBroadcastBadge}
		</div>
		<h1 class="text-3xl font-extrabold tracking-tight md:text-4xl">
			{data.editing ? strings.broadcasts.editPageTitle : strings.broadcasts.createTitle}
		</h1>
		<p class="max-w-xl text-sm leading-relaxed text-muted-foreground">
			{strings.broadcasts.createDescription}
		</p>
	</header>

	{#if data.hasActive}
		<div class="rounded-2xl border border-warning-500/30 bg-warning-500/10 p-5">
			<p class="text-sm font-semibold">{strings.broadcasts.alreadyHasActiveTitle}</p>
			<p class="mt-1 text-xs text-muted-foreground">
				{strings.broadcasts.alreadyHasActiveDesc}
			</p>
			<Button href={resolve('/broadcasts')} variant="outline" size="sm" class="mt-3">
				{strings.broadcasts.toMyBroadcastsBtn}
			</Button>
		</div>
	{:else}
		<Card class="gap-0 p-5 md:p-6">
			<BroadcastForm
				library={data.library}
				editing={data.editing}
				coverOptions={data.coverOptions}
				coverUploadsEnabled={data.coverUploadsEnabled}
				coverMaxBytes={data.coverMaxBytes}
			/>
		</Card>
	{/if}

	<div class="rounded-2xl border border-border/60 bg-muted/20 p-4">
		<p class="text-xs font-semibold">{strings.broadcasts.whatsAvailableTitle}</p>
		<ul class="mt-2 space-y-1 text-xs text-muted-foreground">
			{#each strings.broadcasts.whatsAvailableItems as item (item)}
				<li>{item}</li>
			{/each}
		</ul>
	</div>
</div>
