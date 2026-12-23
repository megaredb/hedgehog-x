<script lang="ts">
	import type { AutosaveStatus } from '$lib/shared/lib/actions/autosave';
	import { Check, Loader2, TriangleAlert } from '@lucide/svelte';

	interface Props {
		status: AutosaveStatus;
	}

	let { status }: Props = $props();
</script>

{#if status !== 'idle'}
	<span
		class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium {status ===
		'saving'
			? 'border-border bg-muted/60 text-muted-foreground'
			: status === 'saved'
				? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
				: status === 'error'
					? 'border-destructive/30 bg-destructive/10 text-destructive'
					: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'}"
		role="status"
		aria-live="polite"
	>
		{#if status === 'saving'}
			<Loader2 class="h-3 w-3 animate-spin" />
			<span>Сохранение…</span>
		{:else if status === 'saved'}
			<Check class="h-3 w-3" />
			<span>Сохранено</span>
		{:else if status === 'dirty'}
			<span>Есть изменения…</span>
		{:else if status === 'invalid'}
			<TriangleAlert class="h-3 w-3" />
			<span>Проверьте поля</span>
		{:else if status === 'error'}
			<TriangleAlert class="h-3 w-3" />
			<span>Ошибка сохранения</span>
		{/if}
	</span>
{/if}
