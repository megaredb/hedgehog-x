<script lang="ts">
	import AdminAnalyticsPage from '$lib/features/admin/ui/analytics/AdminAnalyticsPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<AdminAnalyticsPage {data} />
