<script lang="ts">
	import BroadcastDetailPage from '$lib/features/broadcasts/ui/BroadcastDetailPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<BroadcastDetailPage {data} />
