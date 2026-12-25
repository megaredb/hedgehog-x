<script lang="ts">
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Alert } from '$lib/shared/ui/alert';
	import { RefreshCw } from '@lucide/svelte';

	let {
		loading,
		statusError,
		formError,
		formSuccess,
		formMessage
	}: {
		loading: boolean;
		statusError: string;
		formError?: string | null;
		formSuccess?: boolean;
		formMessage?: string | null;
	} = $props();
</script>

{#if loading}
	<div
		class="flex items-center gap-2 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground"
		role="status"
	>
		<RefreshCw class="h-4 w-4 animate-spin" />
		{adminStrings.integrationsCheckingAll}
	</div>
{:else if statusError}
	<Alert variant="error">{statusError}</Alert>
{/if}

{#if formError}
	<Alert variant="error">{formError}</Alert>
{:else if formSuccess}
	<Alert variant="success">{formMessage ?? strings.common.done}</Alert>
{/if}
