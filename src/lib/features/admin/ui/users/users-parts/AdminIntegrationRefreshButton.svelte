<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { RefreshCw } from '@lucide/svelte';

	let { loading, onclick }: { loading: boolean; onclick: () => void } = $props();
</script>

<Button
	type="button"
	size="sm"
	variant="outline"
	class="gap-1"
	{loading}
	disabled={loading}
	{onclick}
>
	<RefreshCw class="h-3.5 w-3.5 {loading ? 'animate-spin' : ''}" />
	{adminStrings.integrationsCheckBtn}
</Button>
