<script lang="ts">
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

	$effect(() => {
		const node = container;
		const url = src;
		if (!node || !url) return;
		let cancelled = false;
		let animation: { destroy: () => void } | null = null;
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
				if (cancelled) return;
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
				// A broken sticker should not break the chat; leave the empty box.
			}
		})();
		return () => {
			cancelled = true;
			animation?.destroy();
		};
	});
</script>

<div bind:this={container} class={className} role="img" aria-label={label}></div>
