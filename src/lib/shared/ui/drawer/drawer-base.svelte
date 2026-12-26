<script lang="ts">
	import { ArrowLeft, X } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/cn';

	export type DrawerHeight = 'auto' | 'full';

	interface Props {
		title?: string;
		description?: string;
		children: Snippet;
		footer?: Snippet;
		/** Keep footer outside the scroll body (true) or scroll it with the content (false). */
		stickyFooter?: boolean;
		header?: Snippet;
		trailing?: Snippet;
		showCloseButton?: boolean;
		showHandle?: boolean;
		canGoBack?: boolean;
		onBack?: () => void;
		onClose?: () => void;
		height?: DrawerHeight;
		maxHeightClass?: string;
		/** Custom swipe dismissal is for non-Vaul surfaces; Vaul-based drawers keep native gestures. */
		swipeDismissible?: boolean;
		onSwipeClose?: () => void;
		/** If true, a swipe past the threshold snaps back before calling onClose. */
		confirmSwipeClose?: boolean;
		closeThreshold?: number;
		closeOnEscape?: boolean;
		autofocus?: boolean;
		dialogRole?: boolean;
		ariaLabel?: string;
		ariaHidden?: boolean;
		inert?: boolean;
		class?: string;
		headerClass?: string;
		bodyClass?: string;
		contentClass?: string;
		footerClass?: string;
		dataSlot?: string;
		dataDepth?: number;
		style?: string;
	}

	let {
		title = '',
		description,
		children,
		footer,
		stickyFooter = true,
		header,
		trailing,
		showCloseButton = true,
		showHandle = true,
		canGoBack = false,
		onBack,
		onClose,
		height = 'auto',
		maxHeightClass = 'max-h-[82dvh]',
		swipeDismissible = false,
		onSwipeClose,
		confirmSwipeClose = false,
		closeThreshold = 0.3,
		closeOnEscape = true,
		autofocus = true,
		dialogRole = true,
		ariaLabel,
		ariaHidden = false,
		inert = false,
		class: className = '',
		headerClass = '',
		bodyClass = '',
		contentClass = '',
		footerClass = '',
		dataSlot = 'drawer-surface',
		dataDepth,
		style
	}: Props = $props();

	const titleId = $props.id();
	let surfaceEl = $state<HTMLElement | null>(null);
	let contentEl = $state<HTMLElement | null>(null);
	let bodyEl = $state<HTMLElement | null>(null);
	let hasMoreBelow = $state(false);
	let heightAnimation: Animation | null = null;
	let lastHeight = 0;
	let snapTimer: ReturnType<typeof setTimeout> | undefined;

	type Gesture = {
		pointerId: number;
		startY: number;
		distance: number;
		dragging: boolean;
	};

	let gesture: Gesture | null = null;
	let suppressClick = false;

	function prefersReducedMotion(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function updateFooterScrollState() {
		if (!bodyEl) {
			hasMoreBelow = false;
			return;
		}
		hasMoreBelow = bodyEl.scrollHeight - bodyEl.scrollTop - bodyEl.clientHeight > 1;
	}

	function measureHeight() {
		updateFooterScrollState();
		if (height === 'full') return;
		const surface = surfaceEl;
		if (!surface) return;
		const nextHeight = surface.getBoundingClientRect().height;
		if (lastHeight === 0) {
			lastHeight = nextHeight;
			return;
		}
		if (Math.abs(nextHeight - lastHeight) < 0.5) return;
		const from = lastHeight;
		lastHeight = nextHeight;
		if (prefersReducedMotion()) return;
		heightAnimation?.cancel();
		heightAnimation = surface.animate([{ height: from + 'px' }, { height: nextHeight + 'px' }], {
			duration: 260,
			easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
		});
		heightAnimation.finished.catch(() => {});
	}

	$effect(() => {
		const content = contentEl;
		const surface = surfaceEl;
		if (!content || !surface || height === 'full') return;
		const observer = new ResizeObserver(measureHeight);
		observer.observe(content);
		measureHeight();
		return () => {
			observer.disconnect();
			heightAnimation?.cancel();
			heightAnimation = null;
			lastHeight = 0;
		};
	});

	$effect(() => {
		if (!autofocus || !surfaceEl) return;
		surfaceEl.focus({ preventScroll: true });
	});

	$effect(() => {
		const body = bodyEl;
		if (!body) return;
		const observer = new ResizeObserver(updateFooterScrollState);
		observer.observe(body);
		updateFooterScrollState();
		return () => observer.disconnect();
	});

	function scrollableParent(target: EventTarget | null): HTMLElement | null {
		return target instanceof Element
			? target.closest<HTMLElement>('[data-slot="drawer-surface-body"]')
			: null;
	}

	function isSwipeIgnoredTarget(target: EventTarget | null): boolean {
		return target instanceof Element && Boolean(target.closest('[data-drawer-swipe-ignore]'));
	}

	function handlePointerDown(event: PointerEvent) {
		if (!swipeDismissible || event.button !== 0 || event.pointerType === 'touch') return;
		if (isSwipeIgnoredTarget(event.target)) return;
		const scroller = scrollableParent(event.target);
		if (scroller && scroller.scrollTop > 0) return;
		if (gesture) return;
		gesture = { pointerId: event.pointerId, startY: event.clientY, distance: 0, dragging: false };
	}

	function handlePointerMove(event: PointerEvent) {
		if (!gesture || gesture.pointerId !== event.pointerId || !surfaceEl) return;
		const delta = event.clientY - gesture.startY;
		if (delta <= 0) return;
		if (!gesture.dragging) {
			if (delta < 6) return;
			gesture.dragging = true;
			try {
				(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
			} catch {
				// Synthetic pointer events have no active pointer to capture.
			}
		}
		const sheetHeight = surfaceEl.getBoundingClientRect().height;
		const damped = delta <= sheetHeight ? delta : sheetHeight + (delta - sheetHeight) * 0.25;
		gesture.distance = Math.max(0, damped);
		event.preventDefault();
		surfaceEl.style.transition = 'none';
		surfaceEl.style.transform = 'translate3d(0, ' + gesture.distance + 'px, 0)';
	}

	function clearDragStyles() {
		if (snapTimer) {
			clearTimeout(snapTimer);
			snapTimer = undefined;
		}
		if (!surfaceEl) return;
		surfaceEl.style.removeProperty('transition');
		surfaceEl.style.removeProperty('transform');
	}

	function snapBack(after?: () => void) {
		if (!surfaceEl) {
			after?.();
			return;
		}
		surfaceEl.style.transition = 'transform 300ms cubic-bezier(0.32, 0.72, 0, 1)';
		surfaceEl.style.transform = 'translate3d(0, 0, 0)';
		snapTimer = setTimeout(() => {
			snapTimer = undefined;
			clearDragStyles();
			after?.();
		}, 300);
	}

	function finishGesture(event: PointerEvent, cancelled: boolean) {
		if (!gesture || gesture.pointerId !== event.pointerId) return;
		const current = gesture;
		gesture = null;
		try {
			(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		} catch {
			// Capture may already be released.
		}
		if (!current.dragging || !surfaceEl) return;
		suppressClick = true;
		setTimeout(() => (suppressClick = false), 0);
		const sheetHeight = surfaceEl.getBoundingClientRect().height;
		const threshold = Math.max(44, Math.min(100, sheetHeight * closeThreshold));
		if (cancelled || current.distance < threshold) {
			snapBack();
			return;
		}
		if (confirmSwipeClose) {
			snapBack(() => onClose?.());
			return;
		}
		// Keep the current drag offset: Vaul continues the dismissal from here.
		// Clearing the transform first snaps the sheet back up before closing again.
		(onSwipeClose ?? onClose)?.();
	}

	let touchGesture: Gesture | null = null;
	let touchStartX = 0;

	function handleTouchStart(event: TouchEvent) {
		if (!swipeDismissible || event.touches.length !== 1 || gesture || touchGesture) return;
		if (isSwipeIgnoredTarget(event.target)) return;
		const touch = event.touches[0];
		const scroller = scrollableParent(event.target);
		if (scroller && scroller.scrollTop > 0) return;
		touchStartX = touch.clientX;
		touchGesture = { pointerId: -1, startY: touch.clientY, distance: 0, dragging: false };
	}

	function handleTouchMove(event: TouchEvent) {
		const current = touchGesture;
		if (!current || event.touches.length !== 1 || !surfaceEl) return;
		const touch = event.touches[0];
		const dx = touch.clientX - touchStartX;
		const delta = touch.clientY - current.startY;
		if (!current.dragging) {
			if (Math.abs(dx) > Math.abs(delta) && Math.abs(dx) > 10) {
				touchGesture = null;
				return;
			}
			if (delta <= 0) return;
			if (delta < 6) return;
			current.dragging = true;
		}
		const sheetHeight = surfaceEl.getBoundingClientRect().height;
		const damped = delta <= sheetHeight ? delta : sheetHeight + (delta - sheetHeight) * 0.25;
		current.distance = Math.max(0, damped);
		if (event.cancelable) event.preventDefault();
		surfaceEl.style.transition = 'none';
		surfaceEl.style.transform = 'translate3d(0, ' + current.distance + 'px, 0)';
	}

	function finishTouchGesture(cancelled: boolean) {
		const current = touchGesture;
		touchGesture = null;
		if (!current?.dragging || !surfaceEl) return;
		suppressClick = true;
		setTimeout(() => (suppressClick = false), 0);
		const sheetHeight = surfaceEl.getBoundingClientRect().height;
		const threshold = Math.max(44, Math.min(100, sheetHeight * closeThreshold));
		if (cancelled || current.distance < threshold) {
			snapBack();
			return;
		}
		if (confirmSwipeClose) {
			snapBack(() => onClose?.());
			return;
		}
		(onSwipeClose ?? onClose)?.();
	}

	$effect(() => {
		const surface = surfaceEl;
		if (!surface) return;
		const onTouchStart = (event: TouchEvent) => handleTouchStart(event);
		const onTouchMove = (event: TouchEvent) => handleTouchMove(event);
		const onTouchEnd = () => finishTouchGesture(false);
		const onTouchCancel = () => finishTouchGesture(true);
		surface.addEventListener('touchstart', onTouchStart, { passive: true });
		surface.addEventListener('touchmove', onTouchMove, { passive: false });
		surface.addEventListener('touchend', onTouchEnd);
		surface.addEventListener('touchcancel', onTouchCancel);
		return () => {
			surface.removeEventListener('touchstart', onTouchStart);
			surface.removeEventListener('touchmove', onTouchMove);
			surface.removeEventListener('touchend', onTouchEnd);
			surface.removeEventListener('touchcancel', onTouchCancel);
		};
	});

	function handleClickCapture(event: MouseEvent) {
		if (!suppressClick) return;
		suppressClick = false;
		event.preventDefault();
		event.stopPropagation();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !closeOnEscape || !onClose) return;
		if (document.querySelector('[data-slot="modal"]')) return;
		event.preventDefault();
		onClose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	bind:this={surfaceEl}
	draggable="false"
	role={dialogRole ? 'dialog' : undefined}
	aria-modal={dialogRole ? 'true' : undefined}
	aria-labelledby={dialogRole && title ? titleId : undefined}
	aria-label={dialogRole && !title ? ariaLabel : undefined}
	aria-hidden={ariaHidden}
	{inert}
	tabindex={dialogRole ? -1 : undefined}
	data-slot={dataSlot}
	data-depth={dataDepth}
	class={cn(
		'relative flex w-full max-w-full min-w-0 flex-col overflow-clip bg-background text-foreground',
		height === 'full'
			? 'h-[var(--app-height,100dvh)] max-h-[var(--app-height,100dvh)] rounded-none border-0'
			: cn('rounded-t-[1.25rem] border-t border-border/70 shadow-2xl', maxHeightClass),
		className
	)}
	{style}
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={(event) => finishGesture(event, false)}
	onpointercancel={(event) => finishGesture(event, true)}
	onclickcapture={handleClickCapture}
>
	{#if header}
		<div data-slot="drawer-surface-header" class={cn('shrink-0', headerClass)}>
			{#if showHandle}
				<div
					class="mx-auto mb-2 h-1.5 w-10 rounded-full bg-muted-foreground/30"
					aria-hidden="true"
				></div>
			{/if}
			{@render header()}
		</div>
	{:else}
		<div
			data-slot="drawer-surface-header"
			class={cn(
				'shrink-0 bg-background px-4 pt-2 pb-3 select-none',
				height !== 'full' && 'rounded-t-[1.25rem]',
				headerClass
			)}
		>
			{#if showHandle}
				<div
					class="mx-auto mb-2 h-1.5 w-10 rounded-full bg-muted-foreground/30"
					aria-hidden="true"
				></div>
			{/if}
			<div class="flex items-start justify-between gap-2 px-1">
				<div class="flex min-w-0 flex-1 items-start gap-1.5">
					{#if canGoBack && onBack}
						<button
							type="button"
							class="-ml-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
							aria-label={strings.common.back}
							onclick={onBack}
						>
							<ArrowLeft class="size-4" />
						</button>
					{/if}
					<div class="min-w-0">
						<h2 id={titleId} class="text-lg leading-tight font-bold tracking-tight">{title}</h2>
						{#if description}
							<p class="mt-0.5 text-xs text-muted-foreground">{description}</p>
						{/if}
					</div>
				</div>
				{@render trailing?.()}
				{#if showCloseButton && onClose}
					<button
						type="button"
						class="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						aria-label={strings.common.close}
						onclick={onClose}
					>
						<X class="size-4" />
					</button>
				{/if}
			</div>
		</div>
	{/if}

	<div class="flex min-h-0 min-w-0 flex-1 flex-col px-2 py-1">
		<div
			bind:this={bodyEl}
			data-slot="drawer-surface-body"
			onscroll={updateFooterScrollState}
			class={cn(
				'mx-[-0.5rem] my-[-0.25rem] min-h-0 min-w-0 flex-1 [scrollbar-width:none] overflow-x-hidden overflow-y-auto overscroll-contain px-6 py-6 [&::-webkit-scrollbar]:hidden',
				bodyClass
			)}
		>
			<div bind:this={contentEl} class={cn('min-w-0', contentClass)}>
				{@render children()}
				{#if footer && !stickyFooter}
					<div data-slot="drawer-surface-footer" class={cn('shrink-0', footerClass)}>
						{@render footer()}
					</div>
				{/if}
			</div>
		</div>
	</div>

	{#if footer && stickyFooter}
		<div
			data-slot="drawer-surface-footer"
			class={cn('shrink-0', hasMoreBelow && 'border-t border-border/70', footerClass)}
		>
			{@render footer()}
		</div>
	{/if}
</div>
