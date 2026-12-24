<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { breakdownPagePath } from '../../parts/breakdown-links.svelte';
	import { boardSectionState } from '../../parts/board-lazy-state.svelte';

	let {
		path,
		src,
		label,
		width,
		height,
		variant = 'desktop',
		openMenu = false,
		pressText = undefined
	}: {
		/** Route shown in the caption link and opened in a new tab. */
		path: string;
		/** Actual iframe src; may carry a theme cache-buster. */
		src: string;
		/** Human readable page name next to the monospace path. */
		label: string;
		width: number;
		height: number;
		variant?: 'desktop' | 'phone';
		/** Mobile state artboard: open the real header menu inside the iframe after load. */
		openMenu?: boolean;
		/** Client-only tab to activate after load: click the real aria-pressed button by its text. */
		pressText?: string;
	} = $props();

	let frame = $state<HTMLIFrameElement | null>(null);
	let stage = $state<HTMLDivElement | null>(null);
	let shouldLoad = $state(false);
	let loaded = $state(false);
	let sectionId = $state<string | null>(null);
	let retryTimer: ReturnType<typeof setTimeout> | undefined;
	let readyTimer: ReturnType<typeof setTimeout> | undefined;
	// The gallery is a visual snapshot with pointer-events:none. Blocking child
	// scripts (same-origin DOM remains readable) renders the full SSR layout
	// immediately instead of hydrating dozens of SvelteKit pages at once.
	// Client-side tab clicks and the mobile sheet still need scripts.
	const needsScripts = $derived(Boolean(pressText || openMenu));

	function cancelRetry() {
		if (retryTimer !== undefined) clearTimeout(retryTimer);
		retryTimer = undefined;
	}

	function stopReadyWatch() {
		if (readyTimer !== undefined) clearTimeout(readyTimer);
		readyTimer = undefined;
	}

	// `load` waits for every image/font and 50+ SSR iframes can stay in the
	// interactive state for many seconds. The document already has real content
	// then, so clear the loading veil on DOM readiness rather than on window load.
	function startReadyWatch() {
		stopReadyWatch();
		let attempts = 0;
		const step = () => {
			if (loaded) return;
			try {
				const doc = frame?.contentDocument;
				if (
					doc &&
					(doc.readyState === 'interactive' || doc.readyState === 'complete') &&
					(doc.body?.textContent ?? '').trim().length > 0
				) {
					loaded = true;
					return;
				}
			} catch {
				return;
			}
			attempts += 1;
			if (attempts < 150) readyTimer = setTimeout(step, 100);
		};
		readyTimer = setTimeout(step, 50);
	}

	// The board is dev-only and the iframe is same-origin, so the real mobile
	// header menu can be opened to show the shipped Sheet state.
	function openHeaderMenu() {
		cancelRetry();
		let attempts = 0;
		const step = () => {
			attempts += 1;
			if (attempts > 40) return;
			let doc: Document | null;
			try {
				doc = frame?.contentDocument ?? null;
			} catch {
				return;
			}
			if (!doc) {
				retryTimer = setTimeout(step, 200);
				return;
			}
			if (doc.querySelector('[data-slot="sheet-content"], [role="dialog"]')) return;
			const trigger = Array.from(doc.querySelectorAll<HTMLButtonElement>('header button')).find(
				(button) => button.textContent?.includes('Открыть меню')
			);
			if (!trigger) {
				retryTimer = setTimeout(step, 200);
				return;
			}
			trigger.click();
			// Hydration can lag behind `load`; if the click did nothing, try again.
			retryTimer = setTimeout(() => {
				retryTimer = undefined;
				try {
					if (frame?.contentDocument?.querySelector('[data-slot="sheet-content"], [role="dialog"]'))
						return;
				} catch {
					return;
				}
				step();
			}, 400);
		};
		retryTimer = setTimeout(step, 250);
	}

	function handleLoad() {
		loaded = true;
		if (pressText) activatePressedButton(pressText);
		else if (openMenu) openHeaderMenu();
	}

	// Load every iframe in the active gallery section. Per-frame intersection
	// gating left whole rows of blank rectangles after a jump (and under zoom),
	// because off-view frames were never mounted; the heavy unit for lazy loading
	// is the board section, which is already unloaded offscreen by BoardSection.
	onMount(() => {
		sectionId = stage?.closest<HTMLElement>('section.ub-section')?.dataset.ubLevel ?? null;
	});

	$effect(() => {
		shouldLoad = Boolean(sectionId && boardSectionState.active[sectionId]);
		if (shouldLoad) startReadyWatch();
		else {
			loaded = false;
			cancelRetry();
			stopReadyWatch();
		}
	});

	// A lazy iframe can finish loading before hydration binds `onload`. Run the
	// same activation once the component is mounted if the frame is already there.
	onMount(() => {
		if (frame?.contentDocument?.readyState === 'complete') handleLoad();
	});

	// Some admin tabs are local component state rather than URL params. Click the
	// real aria-pressed control once hydration is ready so the iframe shows that
	// shipped state without duplicating its markup on the board.
	function activatePressedButton(label: string) {
		cancelRetry();
		let attempts = 0;
		const findButton = (doc: Document) =>
			Array.from(doc.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')).find((button) =>
				(button.textContent ?? '').replace(/\s+/g, ' ').trim().includes(label)
			);
		const step = () => {
			attempts += 1;
			if (attempts > 40) return;
			let doc: Document | null;
			try {
				doc = frame?.contentDocument ?? null;
			} catch {
				return;
			}
			if (!doc) {
				retryTimer = setTimeout(step, 200);
				return;
			}
			const button = findButton(doc);
			if (!button) {
				retryTimer = setTimeout(step, 200);
				return;
			}
			if (button.getAttribute('aria-pressed') === 'true') return;
			button.click();
			// The click may land before hydration; verify and retry if it did nothing.
			retryTimer = setTimeout(() => {
				retryTimer = undefined;
				try {
					const current = frame?.contentDocument ? findButton(frame.contentDocument) : null;
					if (current?.getAttribute('aria-pressed') === 'true') return;
				} catch {
					return;
				}
				step();
			}, 400);
		};
		retryTimer = setTimeout(step, 250);
	}

	onDestroy(() => {
		cancelRetry();
		stopReadyWatch();
	});
</script>

<figure class="ub-preview ub-preview--{variant}">
	<figcaption class="ub-preview-meta">
		<a class="ub-preview-path" href={resolve(path as '/')} target="_blank" rel="noopener noreferrer"
			>{path}</a
		>
		<span class="ub-preview-label">{label}</span>
		<a
			class="ub-preview-breakdown ub-breakdown-link"
			href={resolve(breakdownPagePath(path, label) as '/')}
			target="_blank"
			rel="noopener noreferrer"
			title="Токены, shared/ui, иконки и inventory этой страницы">разложить ↗</a
		>
		<span class="ub-preview-size">{width} × {height}</span>
	</figcaption>
	<div bind:this={stage} class="ub-preview-stage" style={`width: ${width}px; height: ${height}px;`}>
		{#if shouldLoad}
			<iframe
				bind:this={frame}
				{src}
				{width}
				{height}
				title={`${label}: ${path}, viewport ${width} × ${height}`}
				loading="eager"
				sandbox={needsScripts ? undefined : 'allow-same-origin'}
				tabindex="-1"
				onload={handleLoad}
			></iframe>
		{:else}
			<div class="ub-preview-placeholder">
				<span class="ub-preview-placeholder-title">{label}</span>
				<span class="ub-preview-placeholder-hint">iframe загружается…</span>
				<button type="button" class="ub-preview-load" onclick={() => (shouldLoad = true)}
					>Загрузить сейчас</button
				>
			</div>
		{/if}
		{#if shouldLoad && !loaded}
			<div class="ub-preview-loading" role="status" aria-label={`Загрузка: ${label}`}>
				<span class="ub-preview-placeholder-title">{label}</span>
				<span class="ub-preview-placeholder-hint">загрузка…</span>
			</div>
		{/if}
	</div>
</figure>

<style>
	.ub-preview {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 0;
		min-width: 0;
	}
	.ub-preview-meta {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 4px 10px;
	}
	.ub-preview-path {
		font: 600 11px/1.4 var(--ub-mono);
		color: var(--foreground);
		text-decoration: none;
	}
	.ub-preview-path:hover {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.ub-preview-path:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
		border-radius: 2px;
	}
	.ub-preview-label {
		font-size: 12px;
		color: var(--muted-foreground);
	}
	.ub-preview-breakdown {
		font: 600 10px/1.4 var(--ub-mono);
		color: var(--color-info-600, #0284c7);
		text-decoration: none;
		white-space: nowrap;
	}
	:global(.dark) .ub-preview-breakdown {
		color: var(--color-info-300, #7dd3fc);
	}
	.ub-preview-breakdown:hover {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.ub-preview-breakdown:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
		border-radius: 2px;
	}
	.ub-preview-size {
		margin-left: auto;
		font: 500 10px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.ub-preview-stage {
		position: relative;
		box-sizing: content-box;
		flex: none;
		overflow: hidden;
		background: var(--background);
	}
	.ub-preview-loading {
		position: absolute;
		inset: 0;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 20px;
		text-align: center;
		background: color-mix(in oklab, var(--muted) 45%, var(--background));
	}
	.ub-preview--desktop .ub-preview-stage {
		outline: 1px solid color-mix(in oklab, var(--foreground) 14%, transparent);
		outline-offset: -1px;
	}
	.ub-preview--phone .ub-preview-stage {
		border: 1px solid color-mix(in oklab, var(--foreground) 24%, transparent);
		border-radius: 22px;
	}
	.ub-preview-stage iframe {
		display: block;
		width: 100%;
		height: 100%;
		border: 0;
		background: var(--background);
		pointer-events: none;
	}
	.ub-preview-placeholder {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		width: 100%;
		height: 100%;
		padding: 20px;
		text-align: center;
		background:
			radial-gradient(
				circle,
				color-mix(in oklab, var(--foreground) 16%, transparent) 1px,
				transparent 1.25px
			),
			color-mix(in oklab, var(--muted) 45%, var(--background));
		background-size:
			18px 18px,
			auto;
	}
	.ub-preview-placeholder-title {
		font: 600 13px/1.4 var(--ub-mono);
		color: var(--foreground);
	}
	.ub-preview-placeholder-hint {
		font-size: 11px;
		line-height: 1.45;
		color: var(--muted-foreground);
	}
	.ub-preview-load {
		border: 1px solid var(--border);
		border-radius: 7px;
		background: var(--background);
		color: var(--foreground);
		padding: 5px 10px;
		font: 600 10px/1.4 var(--ub-mono);
		cursor: pointer;
	}
	.ub-preview-load:hover {
		background: var(--accent);
	}
	.ub-preview-load:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
</style>
