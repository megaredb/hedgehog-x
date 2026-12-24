<script lang="ts">
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import { cn } from '$lib/shared/lib/cn';
	import type { ComponentProps } from 'svelte';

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
		portalProps,
		modal = true,
		onClose,
		children,
		header,
		footer,
		trigger
	}: Props = $props();
	const defaultBodyClass =
		'modal-body min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1';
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
			if (!modal) event.preventDefault();
		}}
		onInteractOutside={(event) => {
			if (!modal) event.preventDefault();
		}}
		class={cn(
			'flex h-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] min-w-0 flex-col gap-4 overflow-hidden p-4 break-words sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:gap-6 sm:p-6',
			widthClass,
			contentClass
		)}
		{showCloseButton}
	>
		{#if header}
			{@render header()}
		{:else if title}
			<Dialog.Header class="min-w-0 shrink-0 pr-8">
				<Dialog.Title class="break-words">{title}</Dialog.Title>
				{#if description}
					<Dialog.Description class="break-words">{description}</Dialog.Description>
				{/if}
			</Dialog.Header>
		{/if}

		{#if children}
			<div class={bodyClass ?? defaultBodyClass}>
				{@render children()}
			</div>
		{/if}

		{#if footer}
			<Dialog.Footer class="min-w-0 shrink-0 flex-wrap gap-2">{@render footer()}</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
