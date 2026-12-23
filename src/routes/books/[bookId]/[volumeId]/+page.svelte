<script lang="ts">
	import Page from '$lib/features/volume/ui/BookVolumePage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<Page {data} />
