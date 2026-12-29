<script lang="ts">
	import type { AboutPageData } from '$lib/server/about-page';
	import { pageTitle } from '$lib/shared/constants';
	import {
		AboutAuthorSection,
		AboutFooter,
		AboutPageHeader,
		AboutPeopleSection,
		buildAboutPeopleSections
	} from '$lib/features/about/ui/about-parts';

	let { data }: { data: AboutPageData } = $props();

	const peopleSections = $derived(
		buildAboutPeopleSections({
			translators: data.translators,
			developers: data.page.data.developers,
			credits: data.page.data.credits,
			sectionOrder: data.page.data.sectionOrder,
			avatars: data.avatars
		})
	);
</script>

<svelte:head>
	<title>{pageTitle(data.page.title)}</title>
	<meta name="description" content={data.page.intro} />
</svelte:head>

<div class="layout-content space-y-12 py-10 md:py-16">
	<AboutPageHeader title={data.page.title} intro={data.page.intro} />

	{#if data.page.data.authorEnabled !== false}
		<AboutAuthorSection
			name={data.page.data.authorName}
			logoUrl={data.page.data.authorLogoUrl}
			content={data.page.content}
		/>
	{/if}

	{#each peopleSections as section (section.variant)}
		<AboutPeopleSection {section} />
	{/each}

	<AboutFooter />
</div>
