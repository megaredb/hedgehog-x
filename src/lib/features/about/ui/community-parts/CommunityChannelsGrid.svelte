<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import type { SiteLink } from '$lib/shared/types';
	import CommunityChannelCard from './CommunityChannelCard.svelte';
	import { enabledCommunityLinks } from './community';

	let { links = [] }: { links?: SiteLink[] } = $props();

	const visibleLinks = $derived(enabledCommunityLinks(links));
</script>

{#if visibleLinks.length > 0}
	<section>
		<h2 class="mb-4 text-xl font-bold tracking-tight">{strings.community.channelsHeading}</h2>
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each visibleLinks as item, itemIndex (item.url + '-' + item.title + '-' + itemIndex)}
				<CommunityChannelCard link={item} />
			{/each}
		</div>
	</section>
{/if}
