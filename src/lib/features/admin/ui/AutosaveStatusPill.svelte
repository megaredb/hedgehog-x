<script lang="ts">
	import type { AutosaveStatus } from '$lib/shared/lib/actions/autosave';
	import { Check, TriangleAlert } from '@lucide/svelte';
	import { Spinner } from '$lib/shared/ui/spinner';
	import { StatusBadge } from '$lib/shared/ui/status-badge';
	import { autosaveStatusView } from '$lib/features/admin/ui/shared-parts';

	interface Props {
		status: AutosaveStatus;
	}

	let { status }: Props = $props();

	const view = $derived(autosaveStatusView(status));
</script>

{#snippet statusIcon()}
	{#if view?.icon === 'spinner'}
		<Spinner size="xs" />
	{:else if view?.icon === 'check'}
		<Check class="h-3 w-3" />
	{:else if view?.icon === 'alert'}
		<TriangleAlert class="h-3 w-3" />
	{/if}
{/snippet}

{#if view}
	<StatusBadge
		variant={view.variant}
		label={view.label}
		class="px-2.5 py-0.5 text-[11px] {status === 'saving'
			? 'border-border bg-muted/60 text-muted-foreground'
			: ''}"
		role="status"
		aria-live="polite"
		icon={view.icon ? statusIcon : undefined}
	/>
{/if}
