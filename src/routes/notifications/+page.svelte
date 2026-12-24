<script lang="ts">
	import NotificationsPage from '$lib/features/notifications/ui/NotificationsPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<NotificationsPage {data} />
