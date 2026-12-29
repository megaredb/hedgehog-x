<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import AdminConfirmOption from './AdminConfirmOption.svelte';
	import { deleteConfirmBlocked } from './delete-confirm';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		confirmLabel: string;
		pending?: boolean;
		requireConfirmation?: boolean;
		confirmed?: boolean;
		confirmationLabel?: string;
		confirmationDescription?: string;
		checkboxName?: string;
		checkboxLabel?: string;
		checkboxDescription?: string;
		checkboxChecked?: boolean;
		onConfirm: () => void;
		onCancel: () => void;
		/** Pass false together with portalProps for inline board previews. */
		modal?: boolean;
		portalProps?: ComponentProps<typeof ConfirmModal>['portalProps'];
	}

	let {
		open = $bindable(),
		title,
		description = '',
		confirmLabel,
		pending = false,
		requireConfirmation = false,
		confirmed = $bindable(false),
		confirmationLabel = '',
		confirmationDescription = '',
		checkboxName = '',
		checkboxLabel = '',
		checkboxDescription = '',
		checkboxChecked = $bindable(false),
		onConfirm,
		onCancel,
		modal = true,
		portalProps
	}: Props = $props();
</script>

<ConfirmModal
	bind:open
	{title}
	{description}
	{confirmLabel}
	confirming={pending}
	confirmDisabled={deleteConfirmBlocked(requireConfirmation, confirmed)}
	destructive
	{onConfirm}
	{onCancel}
	{modal}
	{portalProps}
>
	<div class="space-y-2">
		{#if requireConfirmation}
			<AdminConfirmOption
				bind:checked={confirmed}
				label={confirmationLabel}
				description={confirmationDescription}
			/>
		{/if}
		{#if checkboxName && checkboxLabel}
			<AdminConfirmOption
				bind:checked={checkboxChecked}
				label={checkboxLabel}
				description={checkboxDescription}
			/>
		{/if}
	</div>
</ConfirmModal>
