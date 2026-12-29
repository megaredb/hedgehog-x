<script lang="ts">
	import { pageTitle } from '$lib/shared/constants';
	import LegalSection from './LegalSection.svelte';
	import type { LegalDocument } from './legal';

	let { doc }: { doc: LegalDocument } = $props();
</script>

<svelte:head>
	<title>{pageTitle(doc.title)}</title>
	<meta name="description" content={doc.metaDescription} />
</svelte:head>

<div class="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
	<h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">{doc.title}</h1>
	<p class="mt-3 text-sm text-muted-foreground">{doc.updatedAt}</p>

	<div class="mt-8 space-y-3 text-sm leading-relaxed">
		{#each doc.sections as section (section.heading)}
			<LegalSection {section} />
		{/each}
	</div>
</div>
