<script lang="ts">
	import { Alert } from '$lib/shared/ui/alert';

	let { message = '' }: { message?: string } = $props();
</script>

{#if message}
	<Alert variant="error" class="rounded-lg p-3 text-destructive">{message}</Alert>
{/if}
