<script lang="ts">
	import { enhance } from '$app/forms';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import type { ErrorClearAction } from './errors-view';

	let { confirmAction = $bindable(null) }: { confirmAction?: ErrorClearAction | null } = $props();

	let confirmSubmitting = $state(false);
	let hiddenClearResolvedForm = $state<HTMLFormElement | null>(null);
	let hiddenClearAllForm = $state<HTMLFormElement | null>(null);

	function clearForm(action: ErrorClearAction): HTMLFormElement | null {
		return action === 'clearAll' ? hiddenClearAllForm : hiddenClearResolvedForm;
	}
</script>

<form
	bind:this={hiddenClearResolvedForm}
	method="POST"
	action="?/clearResolved"
	use:enhance={() => {
		confirmSubmitting = true;
		return async ({ update }) => {
			await update();
			confirmSubmitting = false;
			confirmAction = null;
		};
	}}
	class="hidden"
></form>
<form
	bind:this={hiddenClearAllForm}
	method="POST"
	action="?/clearAll"
	use:enhance={() => {
		confirmSubmitting = true;
		return async ({ update }) => {
			await update();
			confirmSubmitting = false;
			confirmAction = null;
		};
	}}
	class="hidden"
></form>

<ConfirmModal
	open={confirmAction !== null}
	title={confirmAction === 'clearAll'
		? adminStrings.clearAllErrorsTitle
		: adminStrings.clearResolvedErrorsTitle}
	description={confirmAction === 'clearAll'
		? adminStrings.clearAllErrorsDesc
		: adminStrings.clearResolvedErrorsDesc}
	confirmLabel={strings.common.delete}
	destructive={true}
	confirming={confirmSubmitting}
	onConfirm={() => {
		if (confirmAction) clearForm(confirmAction)?.requestSubmit();
	}}
	onCancel={() => {
		if (!confirmSubmitting) confirmAction = null;
	}}
/>
