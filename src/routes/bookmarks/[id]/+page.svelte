<script lang="ts">
	import Page from '$lib/features/bookmarks/ui/BookmarkClipPage.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<Page {data} />
