<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Check, Loader2, Save } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		dirty: boolean;
		pending: boolean;
		justSaved?: boolean;
		saveLabel?: string;
		savingLabel?: string;
		extraActions?: Snippet;
	}

	let {
		dirty,
		pending,
		justSaved = false,
		saveLabel = 'Сохранить',
		savingLabel = 'Сохранение…',
		extraActions
	}: Props = $props();
</script>

<div
	class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5"
>
	<div class="flex items-center gap-2 text-xs">
		{#if pending}
			<span class="inline-flex items-center gap-1.5 text-muted-foreground">
				<Loader2 class="h-3.5 w-3.5 animate-spin" />
				{savingLabel}
			</span>
		{:else if dirty}
			<span
				class="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-medium text-amber-600 dark:text-amber-400"
			>
				Есть несохранённые изменения
			</span>
		{:else if justSaved}
			<span
				class="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-medium text-emerald-600 dark:text-emerald-400"
			>
				<Check class="h-3.5 w-3.5" />
				Сохранено
			</span>
		{:else}
			<span class="text-muted-foreground">Все изменения сохранены</span>
		{/if}
	</div>

	<div class="flex flex-wrap items-center gap-2">
		{@render extraActions?.()}
		<Button type="submit" size="sm" class="gap-1.5" disabled={pending || !dirty}>
			{#if pending}
				<Loader2 class="h-3.5 w-3.5 animate-spin" />
				<span>{savingLabel}</span>
			{:else}
				<Save class="h-3.5 w-3.5" />
				<span>{saveLabel}</span>
			{/if}
		</Button>
	</div>
</div>
