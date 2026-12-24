<script lang="ts">
	import Page from '$lib/features/showcase/ui/HomePage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<Page {data} />
