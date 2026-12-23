<script lang="ts">
	import { DownloadsPage } from '$lib/features/downloads';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<DownloadsPage {data} />
