<script lang="ts">
	import type { Component } from 'svelte';
	import { Code, Heart, Languages } from '@lucide/svelte';
	import PersonCard from '../PersonCard.svelte';
	import AboutSectionHeading from './AboutSectionHeading.svelte';
	import type { AboutPeopleSectionView, AboutPersonVariant } from './aboutPeople';

	let { section }: { section: AboutPeopleSectionView } = $props();

	const ICONS: Record<AboutPersonVariant, Component<{ class?: string }>> = {
		translators: Languages,
		developers: Code,
		credits: Heart
	};
</script>

<section class="space-y-6">
	<AboutSectionHeading icon={ICONS[section.variant]} heading={section.heading} />

	<div class="grid grid-cols-1 gap-6 md:grid-cols-2">
		{#each section.people as person (person.key)}
			<PersonCard
				variant={section.variant}
				name={person.name}
				role={person.role}
				description={person.description}
				links={person.links}
				avatar={person.avatar}
			/>
		{/each}
	</div>
</section>
