<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { strings } from '$lib/constants/strings';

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

<Dialog.Root
	bind:open={isOpen}
	onOpenChange={(open) => {
		if (!open) onCancel?.();
	}}
>
	<Dialog.Content
		data-slot="modal"
		showCloseButton={showCloseButton && !busy}
		class="flex h-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] min-w-0 flex-col gap-4 overflow-hidden p-4 break-words sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-md sm:gap-6 sm:p-6"
		onEscapeKeydown={(event) => {
			if (busy) event.preventDefault();
		}}
		onInteractOutside={(event) => {
			if (busy) event.preventDefault();
		}}
	>
		<Dialog.Header class="min-w-0 shrink-0 pr-8">
			<Dialog.Title class="break-words">{title}</Dialog.Title>
			{#if description}
				<Dialog.Description class="break-words">{description}</Dialog.Description>
			{/if}
		</Dialog.Header>

		{#if children}
			<div class="modal-body min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1">
				{@render children()}
			</div>
		{/if}

		<Dialog.Footer class="min-w-0 shrink-0 flex-wrap gap-2">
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
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
