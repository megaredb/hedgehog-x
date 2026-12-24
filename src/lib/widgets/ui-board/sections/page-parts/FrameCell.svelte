<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';

	let {
		path,
		src,
		label,
		width,
		height,
		variant = 'desktop',
		openMenu = false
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
	} = $props();

	let frame = $state<HTMLIFrameElement | null>(null);
	let retryTimer: ReturnType<typeof setTimeout> | undefined;

	function cancelRetry() {
		if (retryTimer !== undefined) clearTimeout(retryTimer);
		retryTimer = undefined;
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
		if (openMenu) openHeaderMenu();
	}

	onDestroy(cancelRetry);
</script>

<figure class="ub-preview ub-preview--{variant}">
	<figcaption class="ub-preview-meta">
		<a class="ub-preview-path" href={resolve(path as '/')} target="_blank" rel="noopener noreferrer"
			>{path}</a
		>
		<span class="ub-preview-label">{label}</span>
		<span class="ub-preview-size">{width} × {height}</span>
	</figcaption>
	<div class="ub-preview-stage" style={`width: ${width}px; height: ${height}px;`}>
		<iframe
			bind:this={frame}
			{src}
			{width}
			{height}
			title={`${label}: ${path}, viewport ${width} × ${height}`}
			loading="lazy"
			tabindex="-1"
			onload={handleLoad}
		></iframe>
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
	.ub-preview-size {
		margin-left: auto;
		font: 500 10px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.ub-preview-stage {
		box-sizing: content-box;
		flex: none;
		overflow: hidden;
		background: var(--background);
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
</style>
