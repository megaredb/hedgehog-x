<script lang="ts">
	import { enhance } from '$app/forms';
	import { beforeNavigate, goto } from '$app/navigation';
	import type { SubmitFunction } from '@sveltejs/kit';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import { dirtyForm } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Alert } from '$lib/shared/ui/alert';
	import type { AdminVolume } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';
	import {
		DialogDiscardConfirm,
		VolumeDeleteSection,
		VolumeFormFields,
		resolveDialogSaveOutcome,
		shouldConfirmDialogDiscard
	} from './dialog-parts';

	interface Props {
		bookId: string;
		volume?: AdminVolume | null;
		onSaved?: (volumeId: string) => void;
		onDeleted?: () => void;
	}

	let { bookId, volume = null, onSaved, onDeleted }: Props = $props();

	let pending = $state(false);
	let dirty = $state(false);
	let justSaved = $state(false);
	let error = $state('');
	let confirmLeaveOpen = $state(false);
	let pendingNavUrl = $state<string | null>(null);
	let bypassLeaveGuard = false;
	const isEditing = $derived(Boolean(volume));

	beforeNavigate((navigation) => {
		if (bypassLeaveGuard) {
			bypassLeaveGuard = false;
			return;
		}
		if (shouldConfirmDialogDiscard(isEditing, dirty, pending)) {
			navigation.cancel();
			pendingNavUrl = navigation.to?.url.href ?? null;
			confirmLeaveOpen = true;
		}
	});

	async function confirmLeave() {
		confirmLeaveOpen = false;
		dirty = false;
		const target = pendingNavUrl;
		pendingNavUrl = null;
		if (target) {
			bypassLeaveGuard = true;
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			await goto(target);
		}
	}

	const submit: SubmitFunction = () => {
		pending = true;
		error = '';
		return async ({ result, update }) => {
			pending = false;
			const outcome = resolveDialogSaveOutcome(result, {
				idKey: 'volumeId',
				fallbackId: volume?.id ?? '',
				fallbackError: adminStrings.volumeSaveError,
				retryError: adminStrings.serverRetryError
			});
			if (outcome.kind === 'success') {
				await preserveScroll(() => update({ reset: false }));
				dirty = false;
				if (isEditing) {
					justSaved = true;
					adminToast.success(adminStrings.volumeSaved);
					return;
				}
				onSaved?.(outcome.id);
			} else if (outcome.kind === 'failure') {
				error = outcome.message;
				adminToast.error(error);
				await preserveScroll(() => update({ reset: false }));
			} else {
				error = outcome.message;
			}
		};
	};

	function handleDeleted() {
		dirty = false;
		onDeleted?.();
	}

	function handleDeleteError(message: string) {
		error = message;
	}
</script>

<div class="space-y-4">
	{#if error}
		<Alert variant="error">{error}</Alert>
	{/if}

	<form
		method="POST"
		action="?/volumeSave"
		enctype="multipart/form-data"
		use:enhance={submit}
		use:dirtyForm={{
			enabled: isEditing,
			onDirtyChange: (v) => {
				dirty = v;
				if (v) justSaved = false;
			}
		}}
		class="space-y-4"
	>
		<VolumeFormFields {bookId} {volume} />

		{#if isEditing}
			<AdminFormSaveBar {dirty} {pending} {justSaved} />
		{:else}
			<div class="flex flex-wrap items-center gap-2 pt-1">
				<Button type="submit" loading={pending} disabled={pending}>
					{pending ? adminStrings.bookCreating : adminStrings.volumeCreateBtn}
				</Button>
			</div>
		{/if}
	</form>

	{#if isEditing && volume}
		<VolumeDeleteSection {volume} onDeleted={handleDeleted} onError={handleDeleteError} />
	{/if}
</div>

<DialogDiscardConfirm
	bind:open={confirmLeaveOpen}
	description="Есть несохранённые изменения тома. Покинуть страницу без сохранения?"
	confirmLabel="Покинуть страницу"
	onConfirm={confirmLeave}
	onCancel={() => {
		confirmLeaveOpen = false;
		pendingNavUrl = null;
	}}
/>
