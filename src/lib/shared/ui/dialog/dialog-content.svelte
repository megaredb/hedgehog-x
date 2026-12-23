<script lang="ts">
	import { Dialog as DialogPrimitive } from 'bits-ui';
	import DialogPortal from '$lib/shared/ui/dialog/dialog-portal.svelte';
	import type { Snippet } from 'svelte';
	import DialogOverlay from '$lib/shared/ui/dialog/dialog-overlay.svelte';
	import { cn, type WithoutChildrenOrChild } from '$lib/shared/lib/cn';
	import type { ComponentProps } from 'svelte';
	import { Button } from '$lib/shared/ui/button/index.js';
	import XIcon from '@lucide/svelte/icons/x';
	import { strings } from '$lib/shared/constants/strings';

	let {
		ref = $bindable(null),
		class: className,
		portalProps,
		children,
		showCloseButton = true,
		onInteractOutside,
		...restProps
	}: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DialogPortal>>;
		children: Snippet;
		showCloseButton?: boolean;
	} = $props();
</script>

<DialogPortal {...portalProps}>
	<DialogOverlay />
	<DialogPrimitive.Content
		bind:ref
		data-slot="dialog-content"
		class={cn(
			'fixed top-1/2 left-1/2 z-[150] grid max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] min-w-0 -translate-x-1/2 -translate-y-1/2 gap-6 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl bg-popover p-6 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-md data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 [&>*]:min-w-0',
			className
		)}
		onInteractOutside={(event) => {
			const target = event.target;
			if (
				target instanceof Element &&
				target.closest(
					'.global-audio-player, [data-slot="drawer-content"], [data-slot="drawer-overlay"]'
				)
			) {
				event.preventDefault();
				return;
			}
			onInteractOutside?.(event);
		}}
		{...restProps}
	>
		{@render children?.()}
		{#if showCloseButton}
			<DialogPrimitive.Close data-slot="dialog-close">
				{#snippet child({ props })}
					<Button variant="ghost" class="absolute top-4 right-4" size="icon-sm" {...props}>
						<XIcon />
						<span class="sr-only">{strings.common.close}</span>
					</Button>
				{/snippet}
			</DialogPrimitive.Close>
		{/if}
	</DialogPrimitive.Content>
</DialogPortal>
