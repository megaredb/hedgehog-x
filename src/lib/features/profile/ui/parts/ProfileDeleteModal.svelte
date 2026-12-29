<script lang="ts">
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import {
		DELETE_CONFIRM_TEXTS,
		computeDeleteButtons,
		nextDeleteConfirmPos
	} from '$lib/shared/lib/delete-confirm';

	interface Props {
		open: boolean;
		/** Performs account deletion and returns an error message, or null after success. */
		onDelete: () => Promise<string | null>;
		/** Runs after a successful deletion (session cleanup and navigation). */
		onDeleted: () => void | Promise<void>;
	}

	let { open = $bindable(false), onDelete, onDeleted }: Props = $props();

	let step = $state(0);
	let confirmPos = $state(0);
	let deleting = $state(false);
	let error = $state<string | null>(null);
	let wasOpen = false;

	$effect(() => {
		if (open && !wasOpen) {
			step = 0;
			confirmPos = Math.floor(Math.random() * 4);
			error = null;
		}
		wasOpen = open;
	});

	const confirmLabel = $derived(DELETE_CONFIRM_TEXTS[step]);
	const buttons = $derived(computeDeleteButtons(confirmLabel, confirmPos));

	function cancel() {
		open = false;
	}

	function advance() {
		if (deleting) return;
		confirmPos = nextDeleteConfirmPos(confirmPos);
		if (step < DELETE_CONFIRM_TEXTS.length - 1) {
			step += 1;
			return;
		}
		void performDelete();
	}

	async function performDelete() {
		deleting = true;
		error = null;
		try {
			const message = await onDelete();
			if (message) {
				error = message;
				return;
			}
			open = false;
			deleting = false;
			await onDeleted();
		} finally {
			deleting = false;
		}
	}
</script>

<BaseModal
	bind:open
	title={DELETE_CONFIRM_TEXTS[step]}
	description={strings.profile.deleteModalDesc}
	showCloseButton={false}
>
	{#if error}
		<p class="mt-3 text-center text-sm text-destructive">{error}</p>
	{/if}

	{#snippet footer()}
		<div class="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
			{#each buttons as btn (btn.key)}
				{#if btn.confirm}
					<Button
						variant="outline"
						class="w-full text-destructive hover:text-destructive"
						loading={deleting}
						disabled={deleting}
						onclick={advance}
					>
						{#if deleting}
							{strings.profile.deletingEllipsis}
						{:else}
							{btn.label}
						{/if}
					</Button>
				{:else}
					<Button
						variant="outline"
						class="w-full"
						loading={deleting}
						disabled={deleting}
						onclick={cancel}
					>
						{btn.label}
					</Button>
				{/if}
			{/each}
		</div>
	{/snippet}
</BaseModal>
