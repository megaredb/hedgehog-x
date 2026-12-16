<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import { strings } from '$lib/constants/strings';
	import adminStrings from '$lib/constants/strings-admin';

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
			if (result.type === 'success') {
				open = false;
				await update({ reset: false });
				onDeleted?.();
			} else if (result.type === 'failure') {
				const data = result.data as { error?: string } | undefined;
				onError?.(data?.error ?? adminStrings.deleteRecordFailed);
				await update({ reset: false });
			} else {
				onError?.(adminStrings.deleteServerError);
			}
		};
	};

	function confirm() {
		if (pending) return;
		if (requireConfirmation && !confirmed) return;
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
		title="Удалить"
		aria-label="Удалить"
		onclick={openModal}
	>
		<Trash2 class="h-3.5 w-3.5" />
	</Button>
{/if}

<form bind:this={formEl} method="POST" {action} use:enhance={submit} class="hidden">
	<input type="hidden" name="id" value={id} />
	{#if checkboxName}
		<input type="hidden" name={checkboxName} value={checkboxChecked ? 'true' : 'false'} />
	{/if}
</form>

<ConfirmModal
	bind:open
	{title}
	{description}
	confirmLabel={buttonLabel}
	confirming={pending}
	confirmDisabled={requireConfirmation && !confirmed}
	onConfirm={confirm}
	onCancel={() => (open = false)}
>
	<div class="space-y-2">
		{#if requireConfirmation}
			<label
				class="flex cursor-pointer items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-left text-xs"
			>
				<input
					type="checkbox"
					bind:checked={confirmed}
					class="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-destructive"
				/>
				<span class="space-y-0.5">
					<span class="block font-medium text-foreground">{confirmationLabel}</span>
					{#if confirmationDescription}
						<span class="block text-[11px] text-muted-foreground">{confirmationDescription}</span>
					{/if}
				</span>
			</label>
		{/if}
		{#if checkboxName && checkboxLabel}
			<label
				class="flex cursor-pointer items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-left text-xs"
			>
				<input
					type="checkbox"
					bind:checked={checkboxChecked}
					class="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-destructive"
				/>
				<span class="space-y-0.5">
					<span class="block font-medium text-foreground">{checkboxLabel}</span>
					{#if checkboxDescription}
						<span class="block text-[11px] text-muted-foreground">{checkboxDescription}</span>
					{/if}
				</span>
			</label>
		{/if}
	</div>
</ConfirmModal>
