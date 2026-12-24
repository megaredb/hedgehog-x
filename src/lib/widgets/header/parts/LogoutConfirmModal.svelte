<script lang="ts">
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';

	let {
		open = $bindable(false),
		confirming = false,
		onConfirm,
		onCancel
	}: {
		open?: boolean;
		confirming?: boolean;
		onConfirm: () => void | Promise<void>;
		onCancel: () => void;
	} = $props();
</script>

<ConfirmModal
	bind:open
	title={strings.nav.signOutConfirmTitle}
	description={strings.nav.signOutConfirmDesc}
	confirmLabel={strings.common.signOut}
	cancelLabel={strings.common.cancel}
	{confirming}
	{onConfirm}
	{onCancel}
/>
