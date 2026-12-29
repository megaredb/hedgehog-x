<script lang="ts">
	import AdminBroadcastAssetsPage from '$lib/features/admin/ui/broadcasts/AdminBroadcastAssetsPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<AdminBroadcastAssetsPage {data} />
