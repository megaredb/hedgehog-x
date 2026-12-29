<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Alert } from '$lib/shared/ui/alert';
	import IllustrationTimingEditor from '$lib/features/admin/ui/content/IllustrationTimingEditor.svelte';
	import { dirtyForm } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import type { AdminChapterOption, AdminIllustration } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';
	import {
		DialogDiscardConfirm,
		DialogFormFooter,
		IllustrationDialogFields,
		buildIllustrationTimingRows,
		resolveDialogSaveOutcome,
		serializeIllustrationTimings,
		shouldConfirmDialogDiscard
	} from './dialog-parts';

	interface Props {
		illustration?: AdminIllustration | null;
		volumeId: string;
		nextSortOrder: number;
		chapters?: AdminChapterOption[];
		timings?: Array<{ chapterId: string; showAtSeconds: number }>;
		onClose: () => void;
		onSaved: (illustrationId: string) => void;
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let {
		illustration = null,
		volumeId,
		nextSortOrder,
		chapters = [],
		timings = [],
		onClose,
		onSaved,
		onToast
	}: Props = $props();

	let open = $state(true);
	let pending = $state(false);
	let dirty = $state(false);
	let justSaved = $state(false);
	let confirmDiscardOpen = $state(false);
	let timingsInput = $state<HTMLInputElement | null>(null);
	let error = $state('');
	const isEditing = $derived(Boolean(illustration));
	let timingRows = $state(untrack(() => buildIllustrationTimingRows(timings, chapters)));
	const timingJson = $derived(serializeIllustrationTimings(timingRows, chapters));

	const submit: SubmitFunction = () => {
		pending = true;
		error = '';
		return async ({ result, update }) => {
			pending = false;
			const outcome = resolveDialogSaveOutcome(result, {
				idKey: 'illustrationId',
				fallbackId: illustration?.id ?? '',
				fallbackError: adminStrings.illustrationSaveError,
				retryError: adminStrings.serverRetryError
			});
			if (outcome.kind === 'success') {
				await preserveScroll(() => update({ reset: false, invalidateAll: !isEditing }));
				dirty = false;
				if (isEditing) {
					justSaved = true;
					onToast('success', adminStrings.illustrationSaved);
					return;
				}
				open = false;
				onToast('success', adminStrings.illustrationAdded);
				onSaved(outcome.id);
			} else if (outcome.kind === 'failure') {
				error = outcome.message;
				onToast('error', error);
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
	title={isEditing ? adminStrings.illustrationEditTitle : adminStrings.illustrationNewTitle}
	description={adminStrings.illustrationModalDesc}
	widthClass="sm:max-w-xl"
	onClose={close}
>
	<div class="min-h-0 space-y-4 pr-1">
		{#if error}
			<Alert variant="error">{error}</Alert>
		{/if}

		<form
			method="POST"
			action="?/illustrationSave"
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
			<input type="hidden" name="volumeId" value={volumeId} />
			{#if isEditing}
				<input type="hidden" name="id" value={illustration?.id ?? ''} />
			{/if}

			<IllustrationDialogFields {illustration} {volumeId} {nextSortOrder} />

			<IllustrationTimingEditor
				{chapters}
				bind:timings={timingRows}
				onchange={() =>
					setTimeout(() => {
						timingsInput?.dispatchEvent(new Event('input', { bubbles: true }));
						timingsInput?.dispatchEvent(new Event('change', { bubbles: true }));
					}, 0)}
			/>
			<input bind:this={timingsInput} type="hidden" name="timings" value={timingJson} />

			<DialogFormFooter
				editing={isEditing}
				{dirty}
				{pending}
				{justSaved}
				submitLabel={adminStrings.illustrationAddBtn}
				pendingLabel={adminStrings.illustrationAdding}
				onClose={close}
			/>
		</form>
	</div>
</BaseModal>

<DialogDiscardConfirm bind:open={confirmDiscardOpen} onConfirm={forceClose} />
