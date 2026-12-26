<script lang="ts">
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { pageTitle } from '$lib/shared/constants';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { strings } from '$lib/shared/constants';
	import { ArrowLeft } from '@lucide/svelte';
	import BroadcastCreateFlow from '$lib/features/broadcasts/ui/BroadcastCreateFlow.svelte';
	import { Button } from '$lib/shared/ui/button';
	import type { BroadcastsNewPageData } from '$lib/server/broadcasts-new-page';

	let { data }: { data: BroadcastsNewPageData } = $props();
	let flowOpen = $state(true);
	let compact = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	function handleFlowClose() {
		void goto(resolve('/broadcasts'));
	}
</script>

<svelte:head
	><title
		>{data.editing
			? pageTitle(strings.broadcasts.editPageTitle)
			: pageTitle(strings.broadcasts.newPageTitle)}</title
	><meta name="description" content={strings.broadcasts.newPageMetaDescription} /></svelte:head
>

<div class="layout-content space-y-5 py-8 md:px-10 md:py-12" style="max-width: 1240px">
	{#if !compact}
		<a
			href={resolve('/broadcasts')}
			class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
		>
			<ArrowLeft class="h-3.5 w-3.5" />
			{strings.broadcasts.backToBroadcasts}
		</a>
	{/if}

	<h1
		class="text-[clamp(2.5rem,4.2vw,3.75rem)] leading-[0.98] font-extrabold tracking-[-0.045em] {compact
			? 'sr-only'
			: ''}"
	>
		{data.editing ? strings.broadcasts.editPageTitle : strings.broadcasts.createTitle}
	</h1>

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
		<BroadcastCreateFlow {data} bind:open={flowOpen} onClose={handleFlowClose} />
	{/if}
</div>
