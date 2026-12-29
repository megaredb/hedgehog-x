<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import DrawerRoot from './drawer.svelte';
	import DrawerContent from './drawer-content.svelte';
	import DrawerTitle from './drawer-title.svelte';
	import DrawerDescription from './drawer-description.svelte';
	import { COMPACT_VIEWPORT_QUERY } from '$lib/shared/lib/device';
	import { resolveDrawerWheelChain } from './drawer-wheel';
	import { cn } from '$lib/shared/lib/cn';
	import type { BottomDrawerVariant } from './drawer-variant';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		leading?: Snippet;
		trailing?: Snippet;
		children: Snippet;
		footer?: Snippet;
		/** The drawer stays open unless the owner sets open=false. */
		onCloseRequest: () => void;
		/** Called when the viewport stops being compact (like the player drawer). Defaults to onCloseRequest. */
		onResizeClose?: () => void;
		/** Runs after the open or close animation has finished. */
		onAnimationEnd?: (open: boolean) => void;
		dismissible?: boolean;
		closeThreshold?: number;
		variant?: BottomDrawerVariant;
		class?: string;
		overlayClass?: string;
	}

	let {
		open,
		title,
		description,
		leading,
		trailing,
		children,
		footer,
		onCloseRequest,
		onResizeClose,
		onAnimationEnd,
		dismissible = true,
		closeThreshold = 0.25,
		variant = 'default',
		class: className,
		overlayClass = 'z-[129]'
	}: Props = $props();

	const contentId = $props.id();
	const frameless = $derived(variant === 'frameless');
	let bodyEl = $state<HTMLElement | null>(null);
	let surfaceEl = $state<HTMLElement | null>(null);
	let showHeaderBorder = $state(false);
	let showFooterBorder = $state(false);
	let heightAnimation: Animation | null = null;
	let lastPanelHeight: number | null = null;
	let heightChangePending = false;
	let blockedDragStartY: number | null = null;
	let blockedDragDistance = 0;
	let blockedDragTimer: number | undefined;
	let blockedDragEl: HTMLElement | null = null;
	let blockedDragPointerId: number | null = null;
	let blockedDragCaptureEl: HTMLElement | null = null;

	function handleDrawerWheel(event: WheelEvent) {
		const body = bodyEl;
		if (!body || event.defaultPrevented || event.ctrlKey) return;
		if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
		const target = event.target;
		if (!(target instanceof Element) || !body.contains(target)) return;
		const chain: { overflowY: string; scrollHeight: number; clientHeight: number }[] = [];
		for (
			let node = target instanceof HTMLElement ? target : null;
			node && node !== body;
			node = node.parentElement
		) {
			const style = getComputedStyle(node);
			chain.push({
				overflowY: style.overflowY,
				scrollHeight: node.scrollHeight,
				clientHeight: node.clientHeight
			});
		}
		if (resolveDrawerWheelChain(chain) !== 'drawer') return;
		const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
		const max = Math.max(0, body.scrollHeight - body.clientHeight);
		if ((delta < 0 && body.scrollTop <= 0) || (delta > 0 && body.scrollTop >= max)) return;
		event.preventDefault();
		body.scrollTop = Math.max(0, Math.min(max, body.scrollTop + delta));
	}

	function updateScrollEdges() {
		const element = bodyEl;
		if (!element) return;
		const atTop = element.scrollTop <= 1;
		const atBottom = element.scrollTop + element.clientHeight >= element.scrollHeight - 1;
		showHeaderBorder = !atTop;
		showFooterBorder = !atBottom;
	}

	function animateDrawerHeight() {
		if (!open) return;
		if (heightAnimation) {
			heightChangePending = true;
			return;
		}
		const panel = document.getElementById(contentId);
		if (!panel) return;
		const nextHeight = panel.getBoundingClientRect().height;
		if (lastPanelHeight === null) {
			lastPanelHeight = nextHeight;
			return;
		}
		if (Math.abs(nextHeight - lastPanelHeight) < 0.5) return;
		const fromHeight = lastPanelHeight;
		lastPanelHeight = nextHeight;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const animation = panel.animate(
			[{ height: `${fromHeight}px` }, { height: `${nextHeight}px` }],
			{ duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
		);
		heightAnimation = animation;
		animation.finished
			.then(() => {
				if (heightAnimation !== animation) return;
				heightAnimation = null;
				lastPanelHeight = panel.getBoundingClientRect().height;
				updateScrollEdges();
				if (heightChangePending) {
					heightChangePending = false;
					requestAnimationFrame(animateDrawerHeight);
				}
			})
			.catch(() => {});
	}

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
		const target = event.target;
		if (
			target instanceof Element &&
			target.closest('button, a, input, textarea, select, label, [role="button"]')
		)
			return;
		const scrollBody =
			target instanceof Element
				? target.closest<HTMLElement>('[data-slot="bottom-drawer-body"]')
				: null;
		if (scrollBody && scrollBody.scrollTop > 0) return;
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

	$effect(() => {
		if (!open || typeof window === 'undefined') return;
		const lockedY = window.scrollY;
		let frame = 0;
		const keepPageStill = () => {
			if (Math.abs(window.scrollY - lockedY) < 1) return;
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				window.scrollTo(0, lockedY);
			});
		};
		window.addEventListener('scroll', keepPageStill, { passive: true });
		return () => {
			window.removeEventListener('scroll', keepPageStill);
			if (frame) cancelAnimationFrame(frame);
		};
	});

	$effect(() => {
		if (!open || !bodyEl || !surfaceEl || typeof window === 'undefined') return;
		if (lastPanelHeight === null) {
			lastPanelHeight = document.getElementById(contentId)?.getBoundingClientRect().height ?? null;
		}
		updateScrollEdges();
		const sync = () => {
			if (heightAnimation) {
				heightChangePending = true;
				return;
			}
			updateScrollEdges();
			animateDrawerHeight();
		};
		const mutationObserver = new MutationObserver(sync);
		mutationObserver.observe(bodyEl, {
			childList: true,
			subtree: true,
			attributes: true,
			characterData: true
		});
		const resizeObserver = new ResizeObserver(sync);
		resizeObserver.observe(bodyEl);
		resizeObserver.observe(surfaceEl);
		return () => {
			mutationObserver.disconnect();
			resizeObserver.disconnect();
			heightAnimation?.cancel();
			heightAnimation = null;
			heightChangePending = false;
			lastPanelHeight = null;
		};
	});
</script>

<DrawerRoot
	{open}
	shouldScaleBackground={false}
	{dismissible}
	{closeThreshold}
	{onAnimationEnd}
	onOpenChange={(next) => {
		if (!next) onCloseRequest();
	}}
>
	<DrawerContent
		id={contentId}
		tabindex={-1}
		style={frameless ? 'touch-action: none' : 'touch-action: pan-y'}
		hideHandle
		{overlayClass}
		class={cn(
			'z-[130] overflow-clip p-0 data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:h-auto data-[vaul-drawer-direction=bottom]:max-h-[90dvh]',
			frameless
				? 'bg-transparent data-[vaul-drawer-direction=bottom]:rounded-none data-[vaul-drawer-direction=bottom]:border-0'
				: 'bg-background data-[vaul-drawer-direction=bottom]:rounded-t-[1.25rem] data-[vaul-drawer-direction=bottom]:border-t data-[vaul-drawer-direction=bottom]:border-border/70',
			className
		)}
	>
		<div
			bind:this={surfaceEl}
			role="presentation"
			class="flex min-h-0 flex-col"
			onpointerdown={startBlockedSwipe}
			onpointermove={moveBlockedSwipe}
			onpointerup={() => finishBlockedSwipe(true)}
			onpointercancel={() => finishBlockedSwipe(false)}
		>
			{#if !frameless}
				<div
					data-slot="bottom-drawer-header"
					role="presentation"
					class="shrink-0 cursor-grab touch-none bg-background px-4 pt-2 pb-3 select-none {showHeaderBorder
						? 'border-b border-border/70'
						: ''}"
				>
					<div
						class="mx-auto mb-2 h-1.5 w-10 rounded-full bg-muted-foreground/30"
						aria-hidden="true"
					></div>
					<div class="flex items-center justify-between gap-3 px-1">
						<div class="flex min-w-0 flex-1 items-start gap-1.5">
							{@render leading?.()}
							<div class="min-w-0">
								<DrawerTitle class="text-lg font-bold tracking-tight">{title}</DrawerTitle>
								{#if description}
									<DrawerDescription class="text-xs text-muted-foreground"
										>{description}</DrawerDescription
									>
								{/if}
							</div>
						</div>
						{@render trailing?.()}
					</div>
				</div>
			{:else}
				<div class="sr-only">
					<DrawerTitle>{title}</DrawerTitle>
					{#if description}<DrawerDescription>{description}</DrawerDescription>{/if}
				</div>
			{/if}
			<div
				bind:this={bodyEl}
				data-slot="bottom-drawer-body"
				data-vaul-no-drag={frameless ? undefined : ''}
				class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5"
				onscroll={updateScrollEdges}
				onwheel={handleDrawerWheel}
			>
				{@render children()}
			</div>
			{#if footer && !frameless}
				<div
					data-slot="bottom-drawer-footer"
					class="shrink-0 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] {showFooterBorder
						? 'border-t border-border/70'
						: ''}"
				>
					{@render footer()}
				</div>
			{/if}
		</div>
	</DrawerContent>
</DrawerRoot>
