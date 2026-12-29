<script lang="ts">
	import * as Dialog from '$lib/shared/ui/dialog';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { X } from '@lucide/svelte';
	import type { ComponentProps, Snippet } from 'svelte';

	let {
		open = $bindable(false),
		background,
		light = false,
		modal = true,
		portalProps,
		children
	}: {
		open?: boolean;
		background: string;
		light?: boolean;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
		children: Snippet;
	} = $props();
</script>

<BaseModal
	mobileDrawer
	drawerVariant="frameless"
	bind:open
	showCloseButton={false}
	{portalProps}
	{modal}
	contentClass="max-h-[94dvh] sm:max-h-[94dvh] w-[calc(100%-1rem)] sm:w-[calc(100%-1rem)] max-w-[400px] gap-0 sm:gap-0 overflow-hidden border-0 bg-transparent p-0 sm:p-0 shadow-none ring-0"
	bodyClass="contents"
>
	<div
		class="relative max-h-[94dvh] overflow-y-auto overscroll-contain rounded-[32px] px-4 pt-14 pb-5 shadow-2xl {light
			? 'text-slate-900'
			: 'text-white'}"
		style={`background: ${background}`}
	>
		<Dialog.Close
			data-guide="support-sheet-close"
			class="absolute top-4 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border shadow-md transition {light
				? 'border-slate-900/20 bg-white/45 text-slate-900 hover:bg-white/70'
				: 'border-white/30 bg-black/15 text-white hover:bg-black/25'}"
		>
			<X class="h-5 w-5" />
		</Dialog.Close>
		{@render children()}
	</div>
</BaseModal>
