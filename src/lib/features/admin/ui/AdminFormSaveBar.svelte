<script lang="ts">
	import type { Snippet } from 'svelte';
	import {
		AdminFormSaveActions,
		AdminFormSaveStatus,
		adminFormSaveBarVisible,
		adminFormSaveState
	} from '$lib/features/admin/ui/shared-parts';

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

	const state = $derived(adminFormSaveState({ dirty, pending, justSaved }));
	const visible = $derived(adminFormSaveBarVisible({ dirty, pending, hideWhenClean }));
</script>

{#if visible}
	<div
		class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 px-3 py-2.5 {sticky
			? 'fixed bottom-4 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-4xl -translate-x-1/2 bg-background/95 shadow-xl backdrop-blur-md'
			: 'bg-muted/20'}"
	>
		<AdminFormSaveStatus {state} {savingLabel} />
		<AdminFormSaveActions
			{dirty}
			{pending}
			{saveLabel}
			{savingLabel}
			{cancelLabel}
			{onCancel}
			{extraActions}
		/>
	</div>
{/if}
