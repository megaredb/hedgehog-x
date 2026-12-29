<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Alert } from '$lib/shared/ui/alert';
	import { dirtyForm } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import type { AdminBook } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';
	import {
		BookDialogFields,
		BookDialogHomeMedia,
		DialogDiscardConfirm,
		DialogFormFooter,
		resolveDialogSaveOutcome,
		shouldConfirmDialogDiscard
	} from './dialog-parts';

	interface Props {
		book?: AdminBook | null;
		onClose: () => void;
		onSaved: (bookId: string) => void;
	}

	let { book = null, onClose, onSaved }: Props = $props();

	let open = $state(true);
	let pending = $state(false);
	let dirty = $state(false);
	let justSaved = $state(false);
	let confirmDiscardOpen = $state(false);
	let error = $state('');
	const isEditing = $derived(Boolean(book));

	const submit: SubmitFunction = () => {
		pending = true;
		error = '';
		return async ({ result, update }) => {
			pending = false;
			const outcome = resolveDialogSaveOutcome(result, {
				idKey: 'bookId',
				fallbackId: book?.id ?? '',
				fallbackError: adminStrings.bookSaveError,
				retryError: adminStrings.serverRetryError
			});
			if (outcome.kind === 'success') {
				await preserveScroll(() => update({ reset: false }));
				dirty = false;
				if (isEditing) {
					justSaved = true;
					adminToast.success(adminStrings.bookSaved);
					return;
				}
				open = false;
				onSaved(outcome.id);
			} else if (outcome.kind === 'failure') {
				error = outcome.message;
				adminToast.error(error);
				await preserveScroll(() => update({ reset: false }));
			} else {
				error = outcome.message;
			}
		};
	};

	function forceClose() {
		dirty = false;
		confirmDiscardOpen = false;
		open = false;
		onClose();
	}

	function close() {
		if (shouldConfirmDialogDiscard(isEditing, dirty, pending)) {
			confirmDiscardOpen = true;
			return;
		}
		forceClose();
	}
</script>

<BaseModal
	bind:open
	title={isEditing ? adminStrings.bookEditTitle : adminStrings.bookNewTitle}
	description={isEditing ? (book?.id ?? '') : adminStrings.bookNewDesc}
	widthClass="sm:max-w-xl"
	onClose={close}
>
	<div class="min-h-0 space-y-4 pr-1">
		{#if error}
			<Alert variant="error">{error}</Alert>
		{/if}

		<form
			method="POST"
			action="?/bookSave"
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
			<input type="hidden" name="mode" value={isEditing ? 'update' : 'create'} />
			{#if isEditing}
				<input type="hidden" name="id" value={book?.id ?? ''} />
			{/if}

			<BookDialogFields {book} editing={isEditing} />
			<BookDialogHomeMedia {book} />

			<DialogFormFooter
				editing={isEditing}
				{dirty}
				{pending}
				{justSaved}
				submitLabel={adminStrings.bookCreateBtn}
				pendingLabel={adminStrings.bookCreating}
				onClose={close}
			/>
		</form>
	</div>
</BaseModal>

<DialogDiscardConfirm bind:open={confirmDiscardOpen} onConfirm={forceClose} />
