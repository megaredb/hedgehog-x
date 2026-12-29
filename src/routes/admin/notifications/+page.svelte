<script lang="ts">
	import AdminNotificationsPage from '$lib/features/admin/ui/notifications/AdminNotificationsPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<AdminNotificationsPage {data} />
