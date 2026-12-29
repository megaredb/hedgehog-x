<script lang="ts">
	import type { SupportPageData } from '$lib/server/support-page';
	import { pageTitle } from '$lib/shared/constants';
	import SupportBlock from '$lib/features/support/ui/SupportBlock.svelte';
	import SupportPageHeader from './SupportPageHeader.svelte';

	let { data }: { data: SupportPageData } = $props();
</script>

<svelte:head>
	<title>{pageTitle(data.page.title)}</title>
	<meta name="description" content={data.page.intro} />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-10">
	<SupportPageHeader title={data.page.title} intro={data.page.intro} content={data.page.content} />

	{#if data.page.data.support}
		<SupportBlock
			support={data.page.data.support}
			tonConnectManifestUrl={data.tonConnectManifestUrl}
			showTonConnect
		/>
	{/if}
</div>
