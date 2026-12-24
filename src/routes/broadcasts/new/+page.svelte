<script lang="ts">
	import Page from '$lib/features/broadcasts/ui/BroadcastsNewPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<Page {data} />
