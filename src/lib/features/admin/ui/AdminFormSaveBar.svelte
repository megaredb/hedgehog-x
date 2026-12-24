<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { Check, Loader2, Save } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		dirty: boolean;
		pending: boolean;
		justSaved?: boolean;
		saveLabel?: string;
		savingLabel?: string;
		extraActions?: Snippet;
		cancelLabel?: string;
		onCancel?: () => void;
		sticky?: boolean;
		hideWhenClean?: boolean;
	}

	let {
		dirty,
		pending,
		justSaved = false,
		saveLabel = 'Сохранить',
		savingLabel = 'Сохранение…',
		extraActions,
		cancelLabel = 'Отменить',
		onCancel,
		sticky = false,
		hideWhenClean = false
	}: Props = $props();
</script>

{#if !hideWhenClean || dirty || pending}
	<div
		class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 px-3 py-2.5 {sticky
			? 'fixed bottom-4 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-4xl -translate-x-1/2 bg-background/95 shadow-xl backdrop-blur-md'
			: 'bg-muted/20'}"
	>
		<div
			class="flex items-center gap-2 text-xs"
			role="status"
			aria-live="polite"
			aria-atomic="true"
		>
			{#if pending}
				<span class="inline-flex items-center gap-1.5 text-muted-foreground">
					<Loader2 class="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
					{savingLabel}
				</span>
			{:else if dirty}
				<span
					class="inline-flex items-center gap-1.5 rounded-full border border-warning-500/30 bg-warning-500/10 px-2.5 py-0.5 font-medium text-warning-600 dark:text-warning-400"
				>
					Есть несохранённые изменения
				</span>
			{:else if justSaved}
				<span
					class="inline-flex items-center gap-1.5 rounded-full border border-success-500/30 bg-success-500/10 px-2.5 py-0.5 font-medium text-success-600 dark:text-success-400"
				>
					<Check class="h-3.5 w-3.5" aria-hidden="true" />
					Сохранено
				</span>
			{:else}
				<span class="text-muted-foreground">Все изменения сохранены</span>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{@render extraActions?.()}
			{#if onCancel}
				<Button type="button" variant="outline" size="sm" onclick={onCancel} disabled={pending}>
					{cancelLabel}
				</Button>
			{/if}
			<Button
				type="submit"
				size="sm"
				class="gap-1.5"
				disabled={pending || !dirty}
				aria-busy={pending}
			>
				{#if pending}
					<Loader2 class="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
					<span>{savingLabel}</span>
				{:else}
					<Save class="h-3.5 w-3.5" aria-hidden="true" />
					<span>{saveLabel}</span>
				{/if}
			</Button>
		</div>
	</div>
{/if}
