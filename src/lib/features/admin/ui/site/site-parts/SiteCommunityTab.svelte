<script lang="ts">
	import { Plus } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { Button } from '$lib/shared/ui/button';
	import CommunityBenefitCard from './CommunityBenefitCard.svelte';
	import CommunityLinkCard from './CommunityLinkCard.svelte';
	import { moveItem, type SiteCommunityState } from './site-page';

	let { community = $bindable<SiteCommunityState>() }: { community: SiteCommunityState } = $props();

	type CommunityKind = 'link' | 'benefit';
	let drag = $state<{ kind: CommunityKind; index: number } | null>(null);
	let dropIndex = $state<number | null>(null);
	const linkIndexes = $derived(community.links.map((_, index) => index));
	const benefitIndexes = $derived(community.benefits.map((_, index) => index));

	function startCardDrag(event: DragEvent, index: number, kind: CommunityKind) {
		drag = { kind, index };
		dropIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', String(index));
		}
	}

	function overCard(event: DragEvent, index: number, kind: CommunityKind) {
		if (!drag || drag.kind !== kind) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		dropIndex = index;
	}

	function endCardDrag() {
		drag = null;
		dropIndex = null;
	}

	function dropCard(event: DragEvent, index: number, kind: CommunityKind) {
		if (!drag || drag.kind !== kind) return;
		event.preventDefault();
		const from = drag.index;
		endCardDrag();
		if (from === index) return;
		if (kind === 'link') community.links = moveItem(community.links, from, index);
		else community.benefits = moveItem(community.benefits, from, index);
		// Structural change fires no input event, so nudge the autosave form.
		notifyAutosave(event.currentTarget as Element);
	}

	function addLink(event: MouseEvent) {
		community.links = [
			...community.links,
			{ enabled: true, title: '', description: '', url: '', icon: 'website' }
		];
		notifyAutosave(event.currentTarget as Element);
	}

	function addBenefit(event: MouseEvent) {
		community.benefits = [
			...community.benefits,
			{ enabled: true, title: '', description: '', icon: 'sparkles' }
		];
		notifyAutosave(event.currentTarget as Element);
	}
</script>

<div class="space-y-3">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h2 class="text-xl font-bold tracking-tight">{adminStrings.siteChannelsTitle}</h2>
			<p class="mt-1 text-xs text-muted-foreground">{adminStrings.siteChannelsDesc}</p>
		</div>
		<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={addLink}>
			<Plus class="h-4 w-4" />
			{adminStrings.siteAddChannelBtn}
		</Button>
	</div>

	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" role="list">
		{#each linkIndexes as index (index)}
			<CommunityLinkCard
				bind:link={community.links[index]}
				dragging={drag?.kind === 'link' && drag.index === index}
				dropTarget={dropIndex === index && drag?.kind === 'link'}
				onDragStart={(event) => startCardDrag(event, index, 'link')}
				onDragOver={(event) => overCard(event, index, 'link')}
				onDragEnd={endCardDrag}
				onDrop={(event) => dropCard(event, index, 'link')}
				onRemove={() => (community.links = community.links.filter((_, i) => i !== index))}
			/>
		{/each}
	</div>
</div>

<div class="rounded-2xl border border-border/60 bg-muted/20 p-6">
	<div class="mb-6 flex flex-wrap items-start justify-between gap-3">
		<div>
			<h2 class="text-xl font-bold tracking-tight">
				{adminStrings.siteWhySubscribeTitle}
			</h2>
			<p class="mt-1 text-xs text-muted-foreground">
				{adminStrings.siteWhySubscribeDesc}
			</p>
		</div>
		<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={addBenefit}>
			<Plus class="h-4 w-4" />
			{adminStrings.siteAddBenefitBtn}
		</Button>
	</div>

	<div class="grid grid-cols-1 gap-6 sm:grid-cols-3" role="list">
		{#each benefitIndexes as index (index)}
			<CommunityBenefitCard
				bind:benefit={community.benefits[index]}
				dragging={drag?.kind === 'benefit' && drag.index === index}
				dropTarget={dropIndex === index && drag?.kind === 'benefit'}
				onDragStart={(event) => startCardDrag(event, index, 'benefit')}
				onDragOver={(event) => overCard(event, index, 'benefit')}
				onDragEnd={endCardDrag}
				onDrop={(event) => dropCard(event, index, 'benefit')}
				onRemove={() => (community.benefits = community.benefits.filter((_, i) => i !== index))}
			/>
		{/each}
	</div>
</div>
