<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import DrawerRoot from './drawer.svelte';
	import DrawerContent from './drawer-content.svelte';
	import DrawerTitle from './drawer-title.svelte';
	import DrawerDescription from './drawer-description.svelte';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		trailing?: Snippet;
		children: Snippet;
		footer?: Snippet;
		/** The drawer stays open unless the owner sets open=false. */
		onCloseRequest: () => void;
		/** Called when the viewport width changes while the drawer is open. Defaults to onCloseRequest. */
		onResizeClose?: () => void;
		dismissible?: boolean;
		class?: string;
	}

	let {
		open,
		title,
		description,
		trailing,
		children,
		footer,
		onCloseRequest,
		onResizeClose,
		dismissible = true,
		class: className
	}: Props = $props();

	let swipeStartY: number | null = null;
	const contentId = $props.id();

	$effect(() => {
		if (!open || typeof document === 'undefined') return;
		let cancelled = false;
		void tick().then(() => {
			if (!cancelled) document.getElementById(contentId)?.focus({ preventScroll: true });
		});
		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		if (!open || typeof window === 'undefined') return;
		const openedWidth = window.innerWidth;
		const closeOnResize = () => {
			if (window.innerWidth !== openedWidth) (onResizeClose ?? onCloseRequest)();
		};
		window.addEventListener('resize', closeOnResize);
		return () => window.removeEventListener('resize', closeOnResize);
	});

	function handlePointerDown(event: PointerEvent) {
		swipeStartY = event.clientY;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events have no active pointer to capture.
		}
	}

	function handlePointerUp(event: PointerEvent) {
		if (swipeStartY === null) return;
		const distance = event.clientY - swipeStartY;
		swipeStartY = null;
		if (distance > 70) onCloseRequest();
	}
</script>

<DrawerRoot
	{open}
	shouldScaleBackground={false}
	{dismissible}
	onOpenChange={(next) => {
		if (!next) onCloseRequest();
	}}
>
	<DrawerContent
		id={contentId}
		tabindex={-1}
		hideHandle
		class="z-120 overflow-hidden bg-background p-0 data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:h-auto data-[vaul-drawer-direction=bottom]:max-h-[90dvh] data-[vaul-drawer-direction=bottom]:rounded-t-[1.75rem] data-[vaul-drawer-direction=bottom]:border-t data-[vaul-drawer-direction=bottom]:border-border/70 {className ??
			''}"
	>
		<div class="flex min-h-0 flex-col">
			<div
				data-slot="bottom-drawer-header"
				role="presentation"
				class="shrink-0 cursor-grab touch-none border-b border-border/70 bg-background px-4 pt-2 pb-3 select-none"
				onpointerdown={handlePointerDown}
				onpointerup={handlePointerUp}
				onpointercancel={() => (swipeStartY = null)}
			>
				<div
					class="mx-auto mb-2 h-1.5 w-10 rounded-full bg-muted-foreground/30"
					aria-hidden="true"
				></div>
				<div class="flex items-center justify-between gap-3 px-1">
					<div class="min-w-0">
						<DrawerTitle class="text-lg font-bold tracking-tight">{title}</DrawerTitle>
						{#if description}
							<DrawerDescription class="text-xs text-muted-foreground"
								>{description}</DrawerDescription
							>
						{/if}
					</div>
					{@render trailing?.()}
				</div>
			</div>
			<div
				data-slot="bottom-drawer-body"
				class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5"
			>
				{@render children()}
			</div>
			{#if footer}
				<div
					data-slot="bottom-drawer-footer"
					class="shrink-0 border-t border-border/70 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
				>
					{@render footer()}
				</div>
			{/if}
		</div>
	</DrawerContent>
</DrawerRoot>
