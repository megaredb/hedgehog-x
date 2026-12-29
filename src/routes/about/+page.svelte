<script lang="ts">
	import Page from '$lib/features/about/ui/AboutPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<Page {data} />
