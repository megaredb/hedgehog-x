<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import DrawerRoot from './drawer.svelte';
	import DrawerContent from './drawer-content.svelte';
	import DrawerTitle from './drawer-title.svelte';
	import DrawerDescription from './drawer-description.svelte';
	import { COMPACT_VIEWPORT_QUERY } from '$lib/shared/lib/device';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		trailing?: Snippet;
		children: Snippet;
		footer?: Snippet;
		/** The drawer stays open unless the owner sets open=false. */
		onCloseRequest: () => void;
		/** Called when the viewport stops being compact (like the player drawer). Defaults to onCloseRequest. */
		onResizeClose?: () => void;
		dismissible?: boolean;
		closeThreshold?: number;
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
		closeThreshold = 0.25,
		class: className
	}: Props = $props();

	const contentId = $props.id();
	let blockedDragStartY: number | null = null;
	let blockedDragDistance = 0;
	let blockedDragTimer: number | undefined;
	let blockedDragEl: HTMLElement | null = null;
	let blockedDragPointerId: number | null = null;
	let blockedDragCaptureEl: HTMLElement | null = null;

	function finishBlockedSwipe(confirm: boolean) {
		const element = blockedDragEl;
		const distance = blockedDragDistance;
		const shouldConfirm =
			confirm &&
			element !== null &&
			distance >=
				Math.min(element.getBoundingClientRect().height, window.innerHeight) * closeThreshold;
		blockedDragEl = null;
		blockedDragStartY = null;
		blockedDragDistance = 0;
		if (blockedDragPointerId !== null) {
			try {
				blockedDragCaptureEl?.releasePointerCapture(blockedDragPointerId);
			} catch {
				// Capture may already be released after pointerup.
			}
			blockedDragPointerId = null;
			blockedDragCaptureEl = null;
		}
		if (!element || distance <= 0) {
			element?.style.removeProperty('transition');
			element?.style.removeProperty('transform');
			return;
		}
		element.style.transition = 'transform 0.5s cubic-bezier(0.32, 0.72, 0, 1)';
		element.style.transform = 'translate3d(0, 0, 0)';
		blockedDragTimer = window.setTimeout(() => {
			blockedDragTimer = undefined;
			element.style.removeProperty('transition');
			element.style.removeProperty('transform');
			if (shouldConfirm && open) onCloseRequest();
		}, 500);
	}

	function startBlockedSwipe(event: PointerEvent) {
		if (dismissible || event.button !== 0) return;
		if (blockedDragStartY !== null) finishBlockedSwipe(false);
		if (blockedDragTimer !== undefined) return;
		blockedDragEl = document.getElementById(contentId);
		if (!blockedDragEl) return;
		blockedDragStartY = event.clientY;
		blockedDragDistance = 0;
		blockedDragPointerId = event.pointerId;
		blockedDragCaptureEl = event.currentTarget as HTMLElement;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events have no active pointer to capture.
		}
	}

	function moveBlockedSwipe(event: PointerEvent) {
		if (blockedDragStartY === null || !blockedDragEl) return;
		const distance = Math.max(0, event.clientY - blockedDragStartY);
		blockedDragDistance = distance;
		if (distance === 0) {
			blockedDragEl.style.removeProperty('transition');
			blockedDragEl.style.removeProperty('transform');
			return;
		}
		blockedDragEl.style.transition = 'none';
		blockedDragEl.style.transform = `translate3d(0, ${distance}px, 0)`;
	}

	$effect(() => {
		if (!open && blockedDragTimer !== undefined) {
			window.clearTimeout(blockedDragTimer);
			blockedDragTimer = undefined;
		}
	});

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
		const media = window.matchMedia(COMPACT_VIEWPORT_QUERY);
		const closeWhenNotCompact = () => {
			if (!media.matches) (onResizeClose ?? onCloseRequest)();
		};
		closeWhenNotCompact();
		media.addEventListener('change', closeWhenNotCompact);
		return () => media.removeEventListener('change', closeWhenNotCompact);
	});

	$effect(() => {
		if (!open || dismissible || typeof document === 'undefined') return;
		const handleOutsidePointerDown = (event: PointerEvent) => {
			if (event.button !== 0) return;
			const target = event.target;
			if (target instanceof Element && target.closest('[data-slot="drawer-content"]')) return;
			if (document.querySelectorAll('[role="dialog"][data-state="open"]').length > 1) return;
			onCloseRequest();
		};
		document.addEventListener('pointerdown', handleOutsidePointerDown, true);
		return () => document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
	});
</script>

<DrawerRoot
	{open}
	shouldScaleBackground={false}
	{dismissible}
	{closeThreshold}
	onOpenChange={(next) => {
		if (!next) onCloseRequest();
	}}
>
	<DrawerContent
		id={contentId}
		tabindex={-1}
		hideHandle
		class="z-120 overflow-clip bg-background p-0 data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:h-auto data-[vaul-drawer-direction=bottom]:max-h-[90dvh] data-[vaul-drawer-direction=bottom]:rounded-t-[1.75rem] data-[vaul-drawer-direction=bottom]:border-t data-[vaul-drawer-direction=bottom]:border-border/70 {className ??
			''}"
	>
		<div class="flex min-h-0 flex-col">
			<div
				data-slot="bottom-drawer-header"
				role="presentation"
				class="shrink-0 cursor-grab touch-none border-b border-border/70 bg-background px-4 pt-2 pb-3 select-none"
				onpointerdown={startBlockedSwipe}
				onpointermove={moveBlockedSwipe}
				onpointerup={() => finishBlockedSwipe(true)}
				onpointercancel={() => finishBlockedSwipe(false)}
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
					class="shrink-0 border-t border-border/70 px-4 pt-3 pb-0"
				>
					{@render footer()}
				</div>
			{/if}
		</div>
	</DrawerContent>
</DrawerRoot>
