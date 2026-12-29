<script lang="ts">
	import { cn, type WithoutChildrenOrChild } from '$lib/shared/lib/cn';
	import DropdownMenuPortal from '$lib/shared/ui/dropdown-menu/dropdown-menu-portal.svelte';
	import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui';
	import type { ComponentProps } from 'svelte';
	import { getContext } from 'svelte';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';

	let {
		ref = $bindable(null),
		sideOffset = 4,
		align = 'start',
		portalProps,
		class: className,
		children,
		...restProps
	}: DropdownMenuPrimitive.ContentProps & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DropdownMenuPortal>>;
	} = $props();

	const menuContext = getContext<{ close: () => void; isOpen: () => boolean } | undefined>(
		'dsh-dropdown-menu-open'
	);
	const menuOpen = $derived(menuContext?.isOpen() ?? false);
	let compact = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	function closeMenu() {
		menuContext?.close();
	}
</script>

{#if compact}
	<BottomDrawer open={menuOpen} title="Меню" onCloseRequest={closeMenu} onResizeClose={closeMenu}>
		<DropdownMenuPrimitive.ContentStatic
			forceMount
			data-slot="dropdown-menu-content"
			class={cn('max-h-[60dvh] overflow-y-auto overscroll-contain p-1', className)}
		>
			{@render children?.()}
		</DropdownMenuPrimitive.ContentStatic>
	</BottomDrawer>
{:else}
	<DropdownMenuPortal {...portalProps}>
		<DropdownMenuPrimitive.Content
			bind:ref
			data-slot="dropdown-menu-content"
			{sideOffset}
			{align}
			class={cn(
				'z-50 w-(--bits-dropdown-menu-anchor-width) min-w-32 overflow-x-hidden overflow-y-auto overscroll-contain rounded-[1.25rem] bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 max-sm:rounded-[1.625rem] data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:overflow-hidden data-closed:fade-out-0 data-closed:zoom-out-95',
				className
			)}
			{...restProps}
		>
			{@render children?.()}
		</DropdownMenuPrimitive.Content>
	</DropdownMenuPortal>
{/if}
