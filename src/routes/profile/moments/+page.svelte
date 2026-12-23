<script lang="ts">
	import Page from '$lib/features/profile/ui/ProfileMomentsPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<Page {data} />
