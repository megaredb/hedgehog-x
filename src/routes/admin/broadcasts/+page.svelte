<script lang="ts">
	import AdminBroadcastsPage from '$lib/features/admin/ui/broadcasts/AdminBroadcastsPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<AdminBroadcastsPage {data} />
