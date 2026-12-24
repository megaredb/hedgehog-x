<script lang="ts">
	import { Code, Heart, Plus } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import type { SiteAboutSection, SitePerson } from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import AboutPersonCard from './AboutPersonCard.svelte';
	import SiteDragHandle from './SiteDragHandle.svelte';
	import { moveItem, type SiteBlockDragState, type SitePersonKind } from './site-page';

	let {
		kind,
		people = $bindable<SitePerson[]>(),
		sectionOrder = $bindable<SiteAboutSection[]>(),
		blockDrag
	}: {
		kind: SitePersonKind;
		people: SitePerson[];
		sectionOrder: SiteAboutSection[];
		blockDrag: SiteBlockDragState;
	} = $props();

	const isDeveloper = $derived(kind === 'developer');
	const section = $derived<SiteAboutSection>(isDeveloper ? 'developers' : 'credits');
	const title = $derived(
		isDeveloper ? adminStrings.siteDevelopersTitle : adminStrings.siteCreditsTitle
	);
	const description = $derived(
		isDeveloper ? adminStrings.siteDevelopersDesc : adminStrings.siteCreditsDesc
	);
	const SectionIcon = $derived(isDeveloper ? Code : Heart);
	const peopleIndexes = $derived(people.map((_, index) => index));

	let personDrag = $state<{ index: number } | null>(null);
	let personDropIndex = $state<number | null>(null);

	function startBlockDrag(event: DragEvent) {
		blockDrag.key = section;
		blockDrag.over = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', section);
		}
	}

	function overBlock(event: DragEvent) {
		if (!blockDrag.key || blockDrag.key === section) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		blockDrag.over = section;
	}

	function endBlockDrag() {
		blockDrag.key = null;
		blockDrag.over = null;
	}

	function dropBlock(event: DragEvent) {
		if (!blockDrag.key) return;
		event.preventDefault();
		const fromKey = blockDrag.key;
		endBlockDrag();
		if (fromKey === section) return;
		const fromIndex = sectionOrder.indexOf(fromKey);
		const toIndex = sectionOrder.indexOf(section);
		if (fromIndex === -1 || toIndex === -1) return;
		sectionOrder = moveItem(sectionOrder, fromIndex, toIndex);
		notifyAutosave(event.currentTarget as Element);
	}

	function startPersonDrag(event: DragEvent, index: number) {
		personDrag = { index };
		personDropIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', String(index));
		}
	}

	function overPerson(event: DragEvent, index: number) {
		if (!personDrag) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		personDropIndex = index;
	}

	function endPersonDrag() {
		personDrag = null;
		personDropIndex = null;
	}

	function dropPerson(event: DragEvent, index: number) {
		event.preventDefault();
		const drag = personDrag;
		endPersonDrag();
		if (!drag || drag.index === index) return;
		people = moveItem(people, drag.index, index);
		notifyAutosave(event.currentTarget as Element);
	}

	function addPerson(event: MouseEvent) {
		people = [
			...people,
			{ enabled: true, userId: '', name: '', role: '', description: '', links: [] }
		];
		notifyAutosave(event.currentTarget as Element);
	}
</script>

<section
	class="rounded-2xl border border-border/60 bg-muted/20 p-4 transition {blockDrag.key === section
		? 'opacity-60'
		: ''} {blockDrag.over === section && blockDrag.key && blockDrag.key !== section
		? 'ring-2 ring-primary ring-offset-2'
		: ''}"
	aria-label={title}
	style:order={sectionOrder.indexOf(section) + 1}
	ondragover={overBlock}
	ondrop={dropBlock}
>
	<div class="mb-3 flex flex-wrap items-center justify-between gap-3">
		<div class="flex min-w-0 items-center gap-2">
			<SiteDragHandle onDragStart={startBlockDrag} onDragEnd={endBlockDrag} />
			<div>
				<h2 class="flex items-center gap-1.5 text-sm font-semibold">
					<SectionIcon class="h-4 w-4 text-primary" />
					{title}
				</h2>
				<p class="text-xs text-muted-foreground">{description}</p>
			</div>
		</div>
		<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={addPerson}>
			<Plus class="h-4 w-4" />
			{adminStrings.siteAddBtn}
		</Button>
	</div>
	{#if people.length === 0}
		<p class="rounded-xl border border-dashed p-4 text-xs text-muted-foreground">
			{adminStrings.siteNoPeople}
		</p>
	{:else}
		<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="list">
			{#each peopleIndexes as index (index)}
				<AboutPersonCard
					bind:person={people[index]}
					{kind}
					dragging={personDrag?.index === index}
					dropTarget={personDropIndex === index && personDrag !== null}
					onDragStart={(event) => startPersonDrag(event, index)}
					onDragOver={(event) => overPerson(event, index)}
					onDragEnd={endPersonDrag}
					onDrop={(event) => dropPerson(event, index)}
					onRemove={() => (people = people.filter((_, i) => i !== index))}
				/>
			{/each}
		</div>
	{/if}
</section>
