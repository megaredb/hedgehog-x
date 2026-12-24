<script lang="ts">
	import BaseModal from './BaseModal.svelte';
	import { Button } from '$lib/shared/ui/button/index.js';
	import { strings } from '$lib/shared/constants';
	import type { ComponentProps } from 'svelte';
	import type * as Dialog from '$lib/shared/ui/dialog/index.js';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		/** Confirm button label */
		confirmLabel?: string;
		/** Cancel button label */
		cancelLabel?: string;
		/** Accent style for cancel button. Defaults to true */
		accentCancel?: boolean;
		/** Destructive style for confirm button (overrides outline confirm & accent cancel) */
		destructive?: boolean;
		/** Confirming loading state */
		confirming?: boolean;
		/** Confirm button disabled state */
		confirmDisabled?: boolean;
		/** Whether to show close button */
		showCloseButton?: boolean;
		/** Portal override for inline dev previews. */
		portalProps?: ComponentProps<typeof Dialog.Portal>;
		/** Pass false to render a non-modal inline preview. */
		modal?: boolean;
		onConfirm?: () => void | Promise<void>;
		onCancel?: () => void;
		children?: import('svelte').Snippet;
	}

	let {
		open: isOpen = $bindable(),
		title,
		description,
		confirmLabel = strings.overlay.confirmDefault,
		cancelLabel = strings.common.cancel,
		accentCancel = true,
		destructive = false,
		confirming = false,
		confirmDisabled = false,
		showCloseButton = true,
		portalProps,
		modal = true,
		onConfirm,
		onCancel,
		children
	}: Props = $props();

	// The modal owns its pending state so async callers that do not pass
	// `confirming` still cannot be double-submitted or dismissed mid-flight.
	let internalBusy = $state(false);
	const busy = $derived(internalBusy || confirming);

	async function handleConfirm() {
		if (busy) return;
		internalBusy = true;
		try {
			await onConfirm?.();
		} finally {
			internalBusy = false;
		}
	}
</script>

{#snippet footer()}
	<Button
		variant={!destructive && accentCancel ? 'default' : 'outline'}
		data-slot="confirm-cancel"
		disabled={busy}
		onclick={onCancel}
	>
		{cancelLabel}
	</Button>
	<Button
		variant={destructive ? 'destructive' : 'outline'}
		data-slot="confirm-ok"
		disabled={busy || confirmDisabled}
		aria-busy={busy}
		onclick={handleConfirm}
	>
		{#if busy}
			{strings.overlay.pleaseWait}
		{:else}
			{confirmLabel}
		{/if}
	</Button>
{/snippet}

<BaseModal
	bind:open={isOpen}
	{title}
	{description}
	{portalProps}
	{modal}
	{showCloseButton}
	closeDisabled={busy}
	onClose={onCancel}
	widthClass="sm:max-w-md"
	{children}
	{footer}
/>
