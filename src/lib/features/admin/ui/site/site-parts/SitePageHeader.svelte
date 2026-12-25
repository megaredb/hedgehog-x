<script lang="ts">
	import { Globe } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';

	let { title = adminStrings.siteTitle }: { title?: string } = $props();
</script>

<header>
	<div class="flex items-center gap-2">
		<Globe class="h-5 w-5 text-primary" />
		<h1 class="text-2xl font-bold tracking-tight">{title}</h1>
	</div>
</header>
