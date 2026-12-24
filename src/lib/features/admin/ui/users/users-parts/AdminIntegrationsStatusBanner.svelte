<script lang="ts">
	import { adminStrings, strings } from '$lib/shared/constants';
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
	<div
		class="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
		role="alert"
	>
		{statusError}
	</div>
{/if}

{#if formError}
	<div
		class="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
		role="alert"
	>
		{formError}
	</div>
{:else if formSuccess}
	<div
		class="rounded-lg border border-success-500/30 bg-success-500/10 p-3 text-sm text-success-700 dark:text-success-300"
		role="status"
	>
		{formMessage ?? strings.common.done}
	</div>
{/if}
