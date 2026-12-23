<script lang="ts">
	import { onDestroy } from 'svelte';

	let {
		src,
		class: className = 'h-32 w-32',
		label = 'Анимированный стикер'
	}: {
		src: string;
		class?: string;
		label?: string;
	} = $props();

	let container = $state<HTMLDivElement | null>(null);

	let loadedNode: HTMLDivElement | null = null;
	let loadedUrl = '';
	let loadId = 0;
	let animation: { destroy: () => void } | null = null;

	onDestroy(() => {
		loadId += 1;
		animation?.destroy();
		animation = null;
		loadedNode = null;
		loadedUrl = '';
	});

	$effect(() => {
		const node = container;
		const url = src;
		if (!node || !url) return;
		// Chat polling replaces message objects and re-runs this effect even though
		// the TGS URL is the same. Keep the running Lottie instance in that case:
		// destroying it and fetching again creates a visible blank gap at loop end.
		if (loadedNode === node && loadedUrl === url) return;
		loadId += 1;
		const requestId = loadId;
		animation?.destroy();
		animation = null;
		loadedNode = node;
		loadedUrl = url;
		void (async () => {
			try {
				const response = await fetch(url);
				if (!response.ok) throw new Error('TGS fetch failed');
				const compressed = await response.arrayBuffer();
				const text = await new Response(
					new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
				).text();
				const animationData = JSON.parse(text) as Record<string, unknown>;
				const mod = await import('lottie-web');
				if (requestId !== loadId) return;
				const lottie = mod.default ?? mod;
				animation = lottie.loadAnimation({
					container: node,
					renderer: 'svg',
					loop: true,
					autoplay: true,
					animationData,
					rendererSettings: { preserveAspectRatio: 'xMidYMid meet' }
				});
			} catch {
				if (requestId === loadId) {
					loadedNode = null;
					loadedUrl = '';
				}
				// A broken sticker should not break the chat; leave the empty box.
			}
		})();
	});
</script>

<div bind:this={container} class={className} role="img" aria-label={label}></div>
