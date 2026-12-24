<script lang="ts">
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import { cn } from '$lib/shared/lib/cn';
	import type { ComponentProps } from 'svelte';
	import {
		MODAL_BODY_CLASS,
		MODAL_CONTENT_CLASS,
		MODAL_FOOTER_CLASS,
		MODAL_HEADER_CLASS,
		isModalDismissBlocked
	} from './modal-chrome';

	interface Props {
		open: boolean;
		title?: string;
		description?: string;
		widthClass?: string;
		/** Extra classes merged into the dialog content after the defaults (can override paddings/sizes). */
		contentClass?: string;
		/** Replaces the default scrollable body wrapper classes. Pass `contents` for a custom layout. */
		bodyClass?: string;
		/** Whether to show close button. Defaults to true. */
		showCloseButton?: boolean;
		/** Blocks Escape/outside dismissal and hides the close button (e.g. while an action is pending). */
		closeDisabled?: boolean;
		/** Portal override for inline dev previews. */
		portalProps?: ComponentProps<typeof Dialog.Portal>;
		/** Pass false to render a non-modal inline preview. */
		modal?: boolean;
		onClose?: () => void;
		children?: import('svelte').Snippet;
		header?: import('svelte').Snippet;
		footer?: import('svelte').Snippet;
		/** Optional trigger (e.g. `Dialog.Trigger` + `Tooltip`) rendered inside the dialog root. */
		trigger?: import('svelte').Snippet;
	}

	let {
		open: isOpen = $bindable(),
		title,
		description,
		widthClass = 'sm:max-w-md',
		contentClass,
		bodyClass,
		showCloseButton = true,
		closeDisabled = false,
		portalProps,
		modal = true,
		onClose,
		children,
		header,
		footer,
		trigger
	}: Props = $props();
</script>

<Dialog.Root
	bind:open={isOpen}
	onOpenChange={(o) => {
		if (!o) onClose?.();
	}}
>
	{#if trigger}
		{@render trigger()}
	{/if}

	<Dialog.Content
		data-slot="modal"
		{portalProps}
		trapFocus={modal}
		preventScroll={modal}
		onEscapeKeydown={(event) => {
			if (isModalDismissBlocked(modal, closeDisabled)) event.preventDefault();
		}}
		onInteractOutside={(event) => {
			if (isModalDismissBlocked(modal, closeDisabled)) event.preventDefault();
		}}
		class={cn(MODAL_CONTENT_CLASS, widthClass, contentClass)}
		showCloseButton={showCloseButton && !closeDisabled}
	>
		{#if header}
			{@render header()}
		{:else if title}
			<Dialog.Header class={MODAL_HEADER_CLASS}>
				<Dialog.Title class="break-words">{title}</Dialog.Title>
				{#if description}
					<Dialog.Description class="break-words">{description}</Dialog.Description>
				{/if}
			</Dialog.Header>
		{/if}

		{#if children}
			<div class={bodyClass ?? MODAL_BODY_CLASS}>
				{@render children()}
			</div>
		{/if}

		{#if footer}
			<Dialog.Footer class={MODAL_FOOTER_CLASS}>{@render footer()}</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
