<script lang="ts">
	import { resolve } from '$app/paths';
	import { adminStrings } from '$lib/shared/constants';
	import { ArrowLeft, Radio } from '@lucide/svelte';
</script>

<a
	href={resolve('/admin/broadcasts')}
	class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
>
	<ArrowLeft class="h-3.5 w-3.5" />
	{adminStrings.broadcastsBackToList}
</a>

<header class="space-y-2">
	<div class="flex items-center gap-2">
		<Radio class="h-5 w-5 text-primary" />
		<h1 class="text-2xl font-bold tracking-tight">{adminStrings.broadcastsNewBtn}</h1>
	</div>
	<p class="max-w-2xl text-sm text-muted-foreground">{adminStrings.broadcastsNewPageDesc}</p>
</header>
