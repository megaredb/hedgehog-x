<script lang="ts">
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import { providerLabel } from '$lib/features/auth/providers';

	interface Props {
		open: boolean;
		providerId: string | null;
		/** Unlinks the provider and returns an error message, or null on success. */
		onUnlink: (providerId: string) => Promise<string | null>;
		onClose?: () => void;
	}

	let { open = $bindable(false), providerId, onUnlink, onClose }: Props = $props();

	let unlinking = $state(false);
	let error = $state<string | null>(null);

	$effect(() => {
		if (open) error = null;
	});

	function cancel() {
		open = false;
		onClose?.();
	}

	async function confirm() {
		if (!providerId || unlinking) return;
		unlinking = true;
		error = null;
		let message: string | null;
		try {
			message = await onUnlink(providerId);
		} finally {
			unlinking = false;
		}
		if (message) {
			error = message;
			return;
		}
		open = false;
		onClose?.();
	}
</script>

<ConfirmModal
	bind:open
	title={providerId
		? strings.profile.unlinkProviderTitle(providerLabel(providerId))
		: strings.profile.unlinkGenericTitle}
	description={strings.profile.unlinkModalDesc}
	confirmLabel={strings.profile.unlinkBtn}
	cancelLabel={strings.common.cancel}
	confirming={unlinking}
	onCancel={cancel}
	onConfirm={confirm}
>
	{#if error}
		<p class="mt-3 text-center text-sm text-destructive">{error}</p>
	{/if}
</ConfirmModal>
