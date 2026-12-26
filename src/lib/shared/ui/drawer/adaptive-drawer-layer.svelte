<script lang="ts">
	import { ArrowLeft, X } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/cn';
	import type { AdaptiveDrawerLayerView } from './adaptive-drawer-types';

	interface Props {
		layer: AdaptiveDrawerLayerView;
		isTop: boolean;
		rootDirty: boolean;
		onBack: () => void;
		onRequestClose: () => void;
		onDismissLayer: () => void;
		onDismissRoot: () => void;
		children: Snippet;
	}

	let {
		layer,
		isTop,
		rootDirty,
		onBack,
		onRequestClose,
		onDismissLayer,
		onDismissRoot,
		children
	}: Props = $props();

	const titleId = $props.id();
	let surfaceEl = $state<HTMLElement | null>(null);
	let contentEl = $state<HTMLElement | null>(null);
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

	function measureHeight() {
		const surface = surfaceEl;
		if (!surface) return;
		const height = surface.getBoundingClientRect().height;
		if (lastHeight === 0) {
			lastHeight = height;
			return;
		}
		if (Math.abs(height - lastHeight) < 0.5) return;
		const from = lastHeight;
		lastHeight = height;
		if (prefersReducedMotion()) return;
		heightAnimation?.cancel();
		heightAnimation = surface.animate([{ height: from + 'px' }, { height: height + 'px' }], {
			duration: 260,
			easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
		});
		heightAnimation.finished.catch(() => {});
	}

	$effect(() => {
		const content = contentEl;
		const surface = surfaceEl;
		if (!content || !surface) return;
		let frame = 0;
		const sync = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				measureHeight();
			});
		};
		const observer = new ResizeObserver(sync);
		observer.observe(content);
		measureHeight();
		return () => {
			observer.disconnect();
			if (frame) cancelAnimationFrame(frame);
			heightAnimation?.cancel();
			heightAnimation = null;
			lastHeight = 0;
		};
	});

	$effect(() => {
		if (!isTop || !surfaceEl) return;
		surfaceEl.focus({ preventScroll: true });
	});

	function scrollableParent(target: EventTarget | null): HTMLElement | null {
		return target instanceof Element
			? target.closest<HTMLElement>('[data-slot="adaptive-drawer-body"]')
			: null;
	}

	function handlePointerDown(event: PointerEvent) {
		if (!isTop || layer.disableSwipeClose || event.button !== 0) return;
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
		const height = surfaceEl.getBoundingClientRect().height;
		// Dampen movement beyond the sheet height instead of allowing it to fly away.
		const damped = delta <= height ? delta : height + (delta - height) * 0.25;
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
		const height = surfaceEl.getBoundingClientRect().height;
		const threshold = Math.max(44, Math.min(100, height * 0.3));
		if (cancelled || current.distance < threshold) {
			snapBack();
			return;
		}
		if (layer.isRootLayer && rootDirty) {
			snapBack(() => onRequestClose());
			return;
		}
		clearDragStyles();
		if (layer.isRootLayer) onDismissRoot();
		else onDismissLayer();
	}

	function handleClickCapture(event: MouseEvent) {
		if (!suppressClick) return;
		suppressClick = false;
		event.preventDefault();
		event.stopPropagation();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && isTop) {
			event.preventDefault();
			onRequestClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div
	bind:this={surfaceEl}
	draggable="false"
	role="dialog"
	aria-modal="true"
	aria-labelledby={titleId}
	aria-hidden={!isTop}
	inert={!isTop}
	tabindex="-1"
	data-slot="adaptive-drawer-layer"
	data-depth={layer.isRootLayer ? 0 : 1}
	class={cn(
		'relative flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-[1.25rem] border-t border-border/70 bg-background text-foreground shadow-2xl outline-none',
		!isTop && 'pointer-events-none'
	)}
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={(event) => finishGesture(event, false)}
	onpointercancel={(event) => finishGesture(event, true)}
	onclickcapture={handleClickCapture}
>
	<div
		data-slot="adaptive-drawer-header"
		class="shrink-0 cursor-grab touch-none bg-background px-4 pt-2 pb-3 select-none"
	>
		<div
			class="mx-auto mb-2 h-1.5 w-10 rounded-full bg-muted-foreground/30"
			aria-hidden="true"
		></div>
		<div class="flex items-start justify-between gap-2 px-1">
			<div class="flex min-w-0 flex-1 items-start gap-1.5">
				{#if layer.canGoBack}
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
					<h2 id={titleId} class="text-lg leading-tight font-bold tracking-tight">{layer.title}</h2>
					{#if layer.description}
						<p class="mt-0.5 text-xs text-muted-foreground">{layer.description}</p>
					{/if}
				</div>
			</div>
			<button
				type="button"
				class="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				aria-label={strings.common.close}
				onclick={onRequestClose}
			>
				<X class="size-4" />
			</button>
		</div>
	</div>

	<div
		data-slot="adaptive-drawer-body"
		class="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-5"
	>
		<div bind:this={contentEl} class="min-w-0">
			{@render children()}
		</div>
	</div>
</div>
