<script lang="ts">
	import AdminContentPage from '$lib/features/admin/ui/content/AdminContentPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<AdminContentPage {data} />
