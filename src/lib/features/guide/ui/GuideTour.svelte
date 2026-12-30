<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { tick, untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { ArrowLeft, ArrowRight, MousePointer2, Pause, Play, RotateCcw, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Switch } from '$lib/shared/ui/switch';
	import { GUIDE_STEPS, computeGuidePanelPlacement, guideTargetIsVisible } from '../guide-model';
	import {
		closeGuide,
		finishGuide,
		goToGuideStep,
		guideState,
		nextGuideStep,
		previousGuideStep,
		startGuide,
		syncGuideSettings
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

	const GUIDE_AUTOSTART_KEY = 'hedgehog:guide-autostart-session';
	const GUIDE_AUDIO_KEY = 'hedgehog:guide-audio-enabled';
	let voiceEnabled = $state(true);
	if (browser) {
		try {
			voiceEnabled = localStorage.getItem(GUIDE_AUDIO_KEY) !== '0';
		} catch {
			voiceEnabled = true;
		}
	}
	let audioPlaying = $state(false);
	let audioBlocked = $state(false);
	let audioFinished = $state(false);
	let audioEl: HTMLAudioElement | null = null;
	const finishedAudioSteps = new SvelteSet<string>();

	const total = $derived(guideState.steps.length);
	const step = $derived(guideState.steps[guideState.index] ?? GUIDE_STEPS[0]);
	const isFirst = $derived(guideState.index <= 0);
	const isLast = $derived(guideState.index >= total - 1);
	const panelWidth = $derived(Math.min(416, Math.max(0, viewport.width - 32)));
	const maxPanelHeight = $derived.by(() => {
		const maxViewportHeight = viewport.height - 32;
		if (!targetRect) return maxViewportHeight;
		const gap = 16;
		const margin = 16;
		const rightSpace = viewport.width - margin - (targetRect.right + gap);
		const leftSpace = targetRect.left - gap - margin;
		if (rightSpace >= panelWidth || leftSpace >= panelWidth) return maxViewportHeight;
		const above = targetRect.top - gap - margin;
		const below = viewport.height - margin - targetRect.bottom - gap;
		return Math.max(120, Math.min(maxViewportHeight, Math.max(above, below)));
	});
	const effectivePanelHeight = $derived(Math.min(panelSize.height || 280, maxPanelHeight));
	const placement = $derived(
		computeGuidePanelPlacement(targetRect, viewport, {
			width: panelWidth,
			height: effectivePanelHeight
		})
	);

	const tapCueStyle = $derived.by(() => {
		if (!targetRect) return '';
		const centerX = Math.min(
			viewport.width - 70,
			Math.max(70, targetRect.left + targetRect.width / 2)
		);
		const above = targetRect.top > 70;
		const y = above ? targetRect.top - 10 : targetRect.bottom + 10;
		return `left:${centerX}px;top:${y}px;transform:translate(-50%, ${above ? '-100%' : '0'});`;
	});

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

	async function toggleStepAudio(): Promise<void> {
		const audio = audioEl;
		if (!audio || !voiceEnabled) return;
		if (audioFinished) {
			audio.currentTime = 0;
			audioFinished = false;
		}
		if (audio.paused) {
			audioBlocked = false;
			try {
				await audio.play();
			} catch {
				audioBlocked = true;
			}
		} else {
			audio.pause();
		}
	}

	// Narration is created for every step with audio; already-finished steps do not autoplay again.
	$effect(() => {
		if (!browser) return;
		const open = guideState.open;
		const url = step.audioUrl;
		const enabled = voiceEnabled;
		const stepId = step.id;
		if (!open) return;
		audioFinished = finishedAudioSteps.has(stepId);
		if (!url || !enabled) return;
		const alreadyFinished = finishedAudioSteps.has(stepId);
		const audio = new Audio(resolveMediaUrl(url));
		audio.preload = 'auto';
		audioEl = audio;
		audioPlaying = false;
		audioBlocked = false;
		audio.addEventListener('play', () => {
			if (audioEl === audio) audioPlaying = true;
		});
		audio.addEventListener('pause', () => {
			if (audioEl === audio) audioPlaying = false;
		});
		audio.addEventListener('ended', () => {
			finishedAudioSteps.add(stepId);
			if (audioEl === audio) {
				audioPlaying = false;
				audioFinished = true;
			}
		});
		if (!alreadyFinished) {
			void audio.play().catch(() => {
				if (audioEl === audio) audioBlocked = true;
			});
		}
		return () => {
			audio.pause();
			audio.removeAttribute('src');
			if (audioEl === audio) {
				audioEl = null;
				audioPlaying = false;
				audioBlocked = false;
			}
		};
	});

	$effect(() => {
		if (!browser) return;
		try {
			localStorage.setItem(GUIDE_AUDIO_KEY, voiceEnabled ? '1' : '0');
		} catch {
			// Voice preference is only a convenience; storage can be unavailable.
		}
	});

	let lastAutoStartedSessionId: string | null = null;
	$effect(() => {
		if (!browser) return;
		const settings = page.data.guideSettings;
		const isAdmin = page.data.isAdmin === true;
		untrack(() => syncGuideSettings(settings, isAdmin));
	});
	$effect(() => {
		if (!browser) return;
		const sessionId = page.data.guideSessionId;
		if (!sessionId || page.data.guideCompleted) return;
		if (lastAutoStartedSessionId === sessionId) return;
		let alreadyShown = false;
		try {
			alreadyShown = localStorage.getItem(GUIDE_AUTOSTART_KEY) === sessionId;
		} catch {
			// localStorage may be unavailable — treat as not shown.
		}
		lastAutoStartedSessionId = sessionId;
		if (alreadyShown) return;
		try {
			localStorage.setItem(GUIDE_AUTOSTART_KEY, sessionId);
		} catch {
			// If storage is unavailable, auto-start still runs once this page load.
		}
		untrack(() => startGuide());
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
		let settleTimer: ReturnType<typeof setTimeout> | null = null;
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
		// Drawer/modal animations move the target after the first measurement.
		settleTimer = setTimeout(() => {
			if (!stopped) locate();
		}, 400);
		window.addEventListener('scroll', measure, true);
		window.addEventListener('resize', measure);
		return () => {
			stopped = true;
			if (timer) clearTimeout(timer);
			if (settleTimer) clearTimeout(settleTimer);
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
	{#if step.press && targetRect}
		<div
			data-guide-press
			aria-hidden="true"
			class="pointer-events-none fixed z-[156] flex items-center gap-2"
			style={tapCueStyle}
		>
			<span class="relative flex size-10 shrink-0 items-center justify-center">
				<span class="absolute inset-0 animate-ping rounded-full bg-primary/40"></span>
				<span
					class="relative grid size-10 place-items-center rounded-full border-2 border-white bg-primary text-primary-foreground shadow-xl"
				>
					<MousePointer2 class="size-5" />
				</span>
			</span>
			<span
				class="rounded-full bg-primary px-3 py-1 text-xs font-semibold whitespace-nowrap text-primary-foreground shadow-lg"
			>
				{strings.guide.tapHint}
			</span>
		</div>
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
		style={`left:${placement.left}px;top:${placement.top}px;width:${panelWidth}px;max-height:${maxPanelHeight}px;`}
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
			{#each guideState.steps as item, index (item.id)}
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

		<label class="mt-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
			<span>{strings.guide.audioLabel}</span>
			<Switch bind:checked={voiceEnabled} aria-label={strings.guide.audioLabel} />
		</label>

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
			{#if step.audioUrl}
				<Button
					variant="outline"
					size="icon-sm"
					aria-label={audioFinished
						? strings.guide.audioRestart
						: audioPlaying
							? strings.guide.audioPause
							: strings.guide.audioPlay}
					title={audioBlocked ? strings.guide.audioAutoplayBlocked : undefined}
					disabled={!voiceEnabled || guideState.busy}
					onclick={() => void toggleStepAudio()}
				>
					{#if audioFinished}
						<RotateCcw class="h-4 w-4" aria-hidden="true" />
					{:else if audioPlaying}
						<Pause class="h-4 w-4" aria-hidden="true" />
					{:else}
						<Play class="h-4 w-4" aria-hidden="true" />
					{/if}
				</Button>
			{/if}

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
