<script lang="ts">
	import { pageTitle } from '$lib/shared/constants';
	import SupportBlock from '$lib/features/support/ui/SupportBlock.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>{pageTitle(data.page.title)}</title>
	<meta name="description" content={data.page.intro} />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-10">
	<div class="mb-8 max-w-2xl text-center sm:text-left">
		<h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">{data.page.title}</h1>
		<p class="mt-2 text-sm text-muted-foreground sm:text-base">
			{data.page.intro}
		</p>
		{#if data.page.content}
			<p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
				{data.page.content}
			</p>
		{/if}
	</div>

	{#if data.page.data.support}
		<SupportBlock
			support={data.page.data.support}
			tonConnectManifestUrl={data.tonConnectManifestUrl}
			showTonConnect
		/>
	{/if}
</div>
