<script lang="ts">
	import { APP_NAME, pageTitle, strings } from '$lib/shared/constants';

	let {
		themeColor,
		defaultOg,
		defaultOgImage,
		ogUrl,
		manifestHref
	}: {
		themeColor: string;
		defaultOg: boolean;
		defaultOgImage: string;
		ogUrl: string;
		manifestHref?: string;
	} = $props();

	const ogTitle = $derived(pageTitle(strings.layout.ogTitle));
</script>

<svelte:head>
	<meta name="theme-color" content={themeColor} />
	{#if defaultOg}
		<meta property="og:site_name" content={APP_NAME} />
		<meta property="og:type" content="website" />
		<meta property="og:title" content={ogTitle} />
		<meta property="og:description" content={strings.layout.ogDescription} />
		<meta property="og:image" content={defaultOgImage} />
		<meta property="og:url" content={ogUrl} />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content={ogTitle} />
		<meta name="twitter:description" content={strings.layout.ogDescription} />
		<meta name="twitter:image" content={defaultOgImage} />
	{/if}
	{#if manifestHref}
		<link rel="manifest" href={manifestHref} />
	{/if}
</svelte:head>
