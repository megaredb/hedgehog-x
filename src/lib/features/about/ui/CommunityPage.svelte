<script lang="ts">
	import type { CommunityPageData } from '$lib/server/community-page';
	import { pageTitle } from '$lib/shared/constants';
	import {
		CommunityBenefits,
		CommunityChannelsGrid,
		CommunityHero
	} from '$lib/features/about/ui/community-parts';

	let { data }: { data: CommunityPageData } = $props();
</script>

<svelte:head>
	<title>{pageTitle(data.page.title)}</title>
	<meta name="description" content={data.page.intro} />
</svelte:head>

<div class="layout-content space-y-10 py-6 md:py-10">
	<CommunityHero title={data.page.title} intro={data.page.intro} content={data.page.content} />

	<CommunityChannelsGrid links={data.page.data.communityLinks ?? []} />

	<CommunityBenefits benefits={data.page.data.benefits ?? []} />
</div>
