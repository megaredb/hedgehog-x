<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Loader2, Save } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { adminFormSaveEnabled } from './admin-form-save';

	interface Props {
		dirty: boolean;
		pending: boolean;
		saveLabel: string;
		savingLabel: string;
		cancelLabel: string;
		onCancel?: () => void;
		extraActions?: Snippet;
	}

	let { dirty, pending, saveLabel, savingLabel, cancelLabel, onCancel, extraActions }: Props =
		$props();
</script>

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
		disabled={!adminFormSaveEnabled({ dirty, pending })}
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
