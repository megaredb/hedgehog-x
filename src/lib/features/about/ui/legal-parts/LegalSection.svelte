<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import type { LegalSectionData } from './legal';

	let { section }: { section: LegalSectionData } = $props();
</script>

<section class="space-y-3">
	<h2 class="text-xl font-bold">{section.heading}</h2>
	{#each section.paragraphs as paragraph, index (index)}
		<p>{paragraph}</p>
	{/each}
	{#if section.link}
		<p>
			{#if section.link.prefix}{section.link.prefix}{/if}<a
				class="underline"
				href={section.link.href}
				rel="noreferrer"
				target="_blank">{section.link.label}</a
			>{section.link.suffix ?? ''}
		</p>
	{/if}
</section>
