<script lang="ts">
	import { Check, Loader2 } from '@lucide/svelte';
	import { StatusBadge } from '$lib/shared/ui/status-badge';
	import type { AdminFormSaveState } from './admin-form-save';

	interface Props {
		state: AdminFormSaveState;
		savingLabel: string;
	}

	let { state, savingLabel }: Props = $props();
</script>

<div class="flex items-center gap-2 text-xs" role="status" aria-live="polite" aria-atomic="true">
	{#if state === 'saving'}
		<span class="inline-flex items-center gap-1.5 text-muted-foreground">
			<Loader2 class="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
			{savingLabel}
		</span>
	{:else if state === 'dirty'}
		<StatusBadge variant="warning" label="Есть несохранённые изменения" dot={false} />
	{:else if state === 'saved'}
		<StatusBadge variant="ok" label="Сохранено" dot={false}>
			{#snippet icon()}
				<Check class="h-3 w-3" aria-hidden="true" />
			{/snippet}
		</StatusBadge>
	{:else}
		<span class="text-muted-foreground">Все изменения сохранены</span>
	{/if}
</div>
