<script lang="ts">
	import AdminSitePage from '$lib/features/admin/ui/site/AdminSitePage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<AdminSitePage {data} />
