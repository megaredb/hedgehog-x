<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { adminStrings, strings } from '$lib/shared/constants';
	import {
		ConfirmDeleteDialog,
		canSubmitDelete,
		deleteCheckboxValue,
		deleteFailureMessage,
		deleteResultOutcome
	} from '$lib/features/admin/ui/shared-parts';

	interface Props {
		id: string;
		title?: string;
		description?: string;
		action?: string;
		buttonLabel?: string;
		text?: string;
		checkboxName?: string;
		checkboxLabel?: string;
		checkboxDescription?: string;
		checkboxDefaultChecked?: boolean;
		/** Requires an explicit "I understand" checkbox before confirming (safety for destructive deletes). */
		requireConfirmation?: boolean;
		confirmationLabel?: string;
		confirmationDescription?: string;
		onDeleted?: () => void;
		onError?: (message: string) => void;
	}

	let {
		id,
		title = adminStrings.deleteRecordTitle,
		description = adminStrings.deleteRecordDesc,
		action = '?/delete',
		buttonLabel = strings.common.delete,
		text = '',
		checkboxName = '',
		checkboxLabel = '',
		checkboxDescription = '',
		checkboxDefaultChecked = false,
		requireConfirmation = false,
		confirmationLabel = adminStrings.understandIrreversible,
		confirmationDescription = '',
		onDeleted,
		onError
	}: Props = $props();

	let open = $state(false);
	let pending = $state(false);
	let checkboxChecked = $state(false);
	let confirmed = $state(false);
	let formEl: HTMLFormElement | null = $state(null);

	function openModal() {
		checkboxChecked = checkboxDefaultChecked;
		confirmed = false;
		open = true;
	}

	const submit: SubmitFunction = () => {
		pending = true;
		return async ({ result, update }) => {
			pending = false;
			const outcome = deleteResultOutcome(result.type);
			if (outcome === 'deleted') {
				open = false;
				await update({ reset: false });
				onDeleted?.();
			} else if (outcome === 'failed') {
				onError?.(deleteFailureMessage('data' in result ? result.data : undefined));
				await update({ reset: false });
			} else {
				onError?.(adminStrings.deleteServerError);
			}
		};
	};

	function confirm() {
		if (!canSubmitDelete({ pending, requireConfirmation, confirmed })) return;
		formEl?.requestSubmit();
	}
</script>

{#if text}
	<Button type="button" variant="destructive" size="sm" class="gap-1.5" onclick={openModal}>
		<Trash2 class="h-3.5 w-3.5" />
		{text}
	</Button>
{:else}
	<Button
		type="button"
		variant="ghost"
		size="icon-sm"
		class="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
		title={strings.common.delete}
		aria-label={strings.common.delete}
		onclick={openModal}
	>
		<Trash2 class="h-3.5 w-3.5" />
	</Button>
{/if}

<form bind:this={formEl} method="POST" {action} use:enhance={submit} class="hidden">
	<input type="hidden" name="id" value={id} />
	{#if checkboxName}
		<input type="hidden" name={checkboxName} value={deleteCheckboxValue(checkboxChecked)} />
	{/if}
</form>

<ConfirmDeleteDialog
	bind:open
	{title}
	{description}
	confirmLabel={buttonLabel}
	{pending}
	{requireConfirmation}
	bind:confirmed
	{confirmationLabel}
	{confirmationDescription}
	{checkboxName}
	{checkboxLabel}
	{checkboxDescription}
	bind:checkboxChecked
	onConfirm={confirm}
	onCancel={() => (open = false)}
/>
