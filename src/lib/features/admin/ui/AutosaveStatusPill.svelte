<script lang="ts">
	import type { AutosaveStatus } from '$lib/shared/lib/actions/autosave';
	import { Check, TriangleAlert } from '@lucide/svelte';
	import { Spinner } from '$lib/shared/ui/spinner';
	import { StatusBadge, type StatusBadgeVariant } from '$lib/shared/ui/status-badge';

	interface Props {
		status: AutosaveStatus;
	}

	let { status }: Props = $props();

	const view = $derived.by((): { variant: StatusBadgeVariant; label: string } | null => {
		switch (status) {
			case 'saving':
				return { variant: 'progress', label: 'Сохранение…' };
			case 'saved':
				return { variant: 'ok', label: 'Сохранено' };
			case 'dirty':
				return { variant: 'warning', label: 'Есть изменения…' };
			case 'invalid':
				return { variant: 'warning', label: 'Проверьте поля' };
			case 'error':
				return { variant: 'error', label: 'Ошибка сохранения' };
			default:
				return null;
		}
	});
</script>

{#if view}
	<StatusBadge
		variant={view.variant}
		label={view.label}
		class="px-2.5 py-0.5 text-[11px] {status === 'saving'
			? 'border-border bg-muted/60 text-muted-foreground'
			: ''}"
		role="status"
		aria-live="polite"
	>
		{#snippet icon()}
			{#if status === 'saving'}
				<Spinner size="xs" />
			{:else if status === 'saved'}
				<Check class="h-3 w-3" />
			{:else if status === 'invalid' || status === 'error'}
				<TriangleAlert class="h-3 w-3" />
			{/if}
		{/snippet}
	</StatusBadge>
{/if}
