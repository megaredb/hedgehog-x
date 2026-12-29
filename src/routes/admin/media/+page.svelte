<script lang="ts">
	import Page from '$lib/features/admin/ui/media/AdminMediaPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<Page {data} />
