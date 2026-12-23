<script lang="ts">
	import Page from '$lib/features/subscription/ui/DonorsPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<Page {data} />
