<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import { ArrowLeft, ArrowRight, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { GUIDE_STEPS, computeGuidePanelPlacement, guideTargetIsVisible } from '../guide-model';
	import {
		closeGuide,
		finishGuide,
		goToGuideStep,
		guideState,
		nextGuideStep,
		previousGuideStep
	} from '../guide.svelte';

	type GuideRect = {
		left: number;
		top: number;
		right: number;
		bottom: number;
		width: number;
		height: number;
	};

	let dialogEl = $state<HTMLElement | null>(null);
	let targetRect = $state<GuideRect | null>(null);
	let viewport = $state({
		width: browser ? window.innerWidth : 1024,
		height: browser ? window.innerHeight : 768
	});
	let panelSize = $state({ width: 416, height: 280 });

	const total = GUIDE_STEPS.length;
	const step = $derived(GUIDE_STEPS[guideState.index] ?? GUIDE_STEPS[0]);
	const isFirst = $derived(guideState.index <= 0);
	const isLast = $derived(guideState.index >= total - 1);
	const panelWidth = $derived(Math.min(416, Math.max(0, viewport.width - 32)));
	const placement = $derived(
		computeGuidePanelPlacement(targetRect, viewport, {
			width: panelWidth,
			height: panelSize.height || 280
		})
	);

	const highlight = $derived.by(() => {
		if (!targetRect) return null;
		const pad = 6;
		const left = Math.max(0, targetRect.left - pad);
		const top = Math.max(0, targetRect.top - pad);
		return {
			left,
			top,
			width: Math.min(viewport.width - left, targetRect.width + pad * 2),
			height: Math.min(viewport.height - top, targetRect.height + pad * 2)
		};
	});

	function findVisibleTarget(selector: string | readonly string[]): HTMLElement | null {
		const selectors = typeof selector === 'string' ? [selector] : selector;
		for (const item of selectors) {
			for (const candidate of document.querySelectorAll<HTMLElement>(item)) {
				const rect = candidate.getBoundingClientRect();
				if (guideTargetIsVisible(rect)) return candidate;
			}
		}
		return null;
	}

	function focusableItems(): HTMLElement[] {
		if (!dialogEl) return [];
		return Array.from(
			dialogEl.querySelectorAll<HTMLElement>(
				'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
			)
		).filter((element) => element.getClientRects().length > 0);
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (!guideState.open) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			closeGuide();
			return;
		}
		if (event.key === 'Tab' && dialogEl) {
			const items = focusableItems();
			if (items.length === 0) {
				event.preventDefault();
				dialogEl.focus();
				return;
			}
			const first = items[0];
			const last = items[items.length - 1];
			const active = document.activeElement;
			if (!(active instanceof HTMLElement) || !dialogEl.contains(active)) {
				event.preventDefault();
				first.focus();
				return;
			}
			if (event.shiftKey && active === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && active === last) {
				event.preventDefault();
				first.focus();
			}
			return;
		}
		if (event.altKey || event.ctrlKey || event.metaKey || guideState.busy) return;
		if (event.key === 'ArrowRight') {
			event.preventDefault();
			void nextGuideStep();
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			void previousGuideStep();
		}
	}

	$effect(() => {
		if (!browser || !guideState.open) return;
		const updateViewport = () => {
			viewport = { width: window.innerWidth, height: window.innerHeight };
		};
		updateViewport();
		window.addEventListener('resize', updateViewport);
		return () => window.removeEventListener('resize', updateViewport);
	});

	$effect(() => {
		if (!browser || !guideState.open || !dialogEl) return;
		const updateSize = () => {
			if (!dialogEl) return;
			const rect = dialogEl.getBoundingClientRect();
			panelSize = { width: rect.width, height: rect.height };
		};
		updateSize();
		const observer = new ResizeObserver(updateSize);
		observer.observe(dialogEl);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (!browser) return;
		if (!guideState.open) {
			targetRect = null;
			return;
		}
		void page.url.pathname;
		const selector = step.target;
		if (!selector) {
			targetRect = null;
			return;
		}
		let stopped = false;
		let timer: ReturnType<typeof setTimeout> | null = null;
		let target: HTMLElement | null = null;
		const measure = () => {
			if (stopped || !target || !target.isConnected) return;
			const rect = target.getBoundingClientRect();
			targetRect = guideTargetIsVisible(rect) ? rect : null;
		};
		const locate = (attempt = 0) => {
			if (stopped) return;
			target = findVisibleTarget(selector);
			if (target) {
				const beforeScroll = target.getBoundingClientRect();
				if (beforeScroll.height >= 130) {
					target.scrollIntoView({ block: 'start', inline: 'nearest' });
					window.scrollBy(0, -72);
				} else {
					target.scrollIntoView({ block: 'center', inline: 'nearest' });
				}
				measure();
				requestAnimationFrame(measure);
				return;
			}
			targetRect = null;
			if (attempt < 24) timer = setTimeout(() => locate(attempt + 1), 60);
		};
		locate();
		window.addEventListener('scroll', measure, true);
		window.addEventListener('resize', measure);
		return () => {
			stopped = true;
			if (timer) clearTimeout(timer);
			window.removeEventListener('scroll', measure, true);
			window.removeEventListener('resize', measure);
		};
	});

	let wasOpen = false;
	let previousFocus: HTMLElement | null = null;
	$effect(() => {
		const open = guideState.open;
		if (open === wasOpen) return;
		wasOpen = open;
		if (!browser) return;
		if (open) {
			previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
			void tick().then(() => {
				if (guideState.open) dialogEl?.focus();
			});
		} else {
			const restore = previousFocus;
			previousFocus = null;
			void tick().then(() => restore?.focus());
		}
	});
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#if guideState.open && browser}
	<div
		class="pointer-events-auto fixed inset-0 z-[154] cursor-default"
		data-guide-blocker
		aria-hidden="true"
	></div>
	{#if highlight}
		<div
			data-guide-highlight
			aria-hidden="true"
			class="pointer-events-none fixed z-[155] rounded-2xl border-2 border-primary ring-4 ring-primary/30"
			style={`left:${highlight.left}px;top:${highlight.top}px;width:${highlight.width}px;height:${highlight.height}px;box-shadow:0 0 0 9999px rgba(0,0,0,0.66);`}
		></div>
	{:else}
		<div class="pointer-events-none fixed inset-0 z-[155] bg-black/65" aria-hidden="true"></div>
	{/if}

	<div
		bind:this={dialogEl}
		role="dialog"
		aria-modal="true"
		aria-labelledby="guide-tour-title"
		aria-describedby="guide-tour-description"
		aria-busy={guideState.busy}
		tabindex="-1"
		data-guide-panel
		data-guide-step={step.id}
		class="pointer-events-auto fixed z-[160] max-h-[calc(100dvh-2rem)] w-full overflow-y-auto rounded-[1.25rem] border border-border/70 bg-popover p-5 text-sm text-popover-foreground shadow-2xl outline-none"
		style={`left:${placement.left}px;top:${placement.top}px;width:${panelWidth}px;`}
	>
		<div class="flex items-start gap-3">
			<span
				aria-hidden="true"
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
				>{guideState.index + 1}</span
			>
			<div class="min-w-0 flex-1">
				<p class="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
					{strings.guide.stepOf(guideState.index + 1, total)}
				</p>
				<h2 id="guide-tour-title" class="mt-0.5 text-lg leading-tight font-bold tracking-tight">
					{step.title}
				</h2>
			</div>
			<Button variant="ghost" size="icon-sm" aria-label={strings.guide.close} onclick={closeGuide}>
				<X class="h-4 w-4" aria-hidden="true" />
			</Button>
		</div>

		<p id="guide-tour-description" class="mt-3 leading-relaxed text-foreground/80">
			{step.description}
		</p>

		{#if guideState.error}
			<p role="alert" class="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-destructive">
				{guideState.error}
			</p>
		{/if}

		<div
			class="mt-4 flex flex-wrap items-center gap-0.5"
			role="group"
			aria-label={strings.guide.progressAria}
		>
			{#each GUIDE_STEPS as item, index (item.id)}
				<button
					type="button"
					aria-label={strings.guide.goToStep(index + 1)}
					aria-current={index === guideState.index ? 'step' : undefined}
					disabled={guideState.busy}
					onclick={() => void goToGuideStep(index)}
					class="group flex h-5 w-4 items-center justify-center rounded-full disabled:cursor-wait"
				>
					<span
						class={index === guideState.index
							? 'h-1.5 w-4 rounded-full bg-primary'
							: 'h-1.5 w-1.5 rounded-full bg-muted-foreground/35 transition-colors group-hover:bg-primary/60'}
					></span>
				</button>
			{/each}
		</div>

		<div class="mt-4 flex items-center justify-between gap-2">
			<Button
				variant="ghost"
				size="sm"
				disabled={isFirst || guideState.busy}
				onclick={() => void previousGuideStep()}
			>
				<ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" />
				{strings.guide.previous}
			</Button>
			{#if isLast}
				<Button size="sm" onclick={finishGuide}>{strings.guide.finish}</Button>
			{:else}
				<Button size="sm" loading={guideState.busy} onclick={() => void nextGuideStep()}>
					{strings.guide.next}
					<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
				</Button>
			{/if}
		</div>
		<p class="mt-2 text-center text-[11px] text-muted-foreground">
			{strings.guide.keyboardHint}
		</p>
	</div>
{/if}
