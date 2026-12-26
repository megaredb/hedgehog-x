<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { Drawer as DrawerPrimitive } from 'vaul-svelte';
	import AdaptiveDrawerLayer from './adaptive-drawer-layer.svelte';
	import type { AdaptiveDrawerLayerView } from './adaptive-drawer-types';

	interface Props {
		open: boolean;
		layers: AdaptiveDrawerLayerView[];
		rootDirty: boolean;
		onBack: () => void;
		onRequestClose: () => void;
		onDismissLayer: () => void;
		onDismissRoot: () => void;
		children: Snippet<[AdaptiveDrawerLayerView]>;
		footer?: Snippet<[AdaptiveDrawerLayerView]>;
	}

	let {
		open,
		layers,
		rootDirty,
		onBack,
		onRequestClose,
		onDismissLayer,
		onDismissRoot,
		children,
		footer: footerSnippet
	}: Props = $props();

	const topLayer = $derived(layers.length > 0 ? layers[layers.length - 1] : undefined);

	let gridEl = $state<HTMLDivElement | null>(null);
	let gridHeight = 0;
	let gridHeightAnimation: Animation | null = null;
	let pendingStackResize = false;
	let lastLayerCount = 0;
	const layerHeights: Record<number, number> = {};

	function startGridHeightAnimation(from: number, to: number, duration: number) {
		const grid = gridEl;
		if (!grid || Math.abs(to - from) < 0.5) return;
		gridHeightAnimation?.cancel();
		gridHeightAnimation = null;
		gridHeight = to;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const animation = grid.animate([{ height: from + 'px' }, { height: to + 'px' }], {
			duration,
			easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
		});
		gridHeightAnimation = animation;
		animation.finished
			.then(() => {
				if (gridHeightAnimation === animation) gridHeightAnimation = null;
			})
			.catch(() => {});
	}

	$effect(() => {
		const count = layers.length;
		if (lastLayerCount === 0) {
			lastLayerCount = count;
			return;
		}
		const previousCount = lastLayerCount;
		if (count === previousCount) return;
		lastLayerCount = count;

		if (count < previousCount) {
			if (!gridEl) return;
			const from = gridEl.getBoundingClientRect().height;
			const target = layerHeights[count] ?? gridHeight;
			pendingStackResize = false;
			startGridHeightAnimation(from, target, 360);
			return;
		}

		gridHeightAnimation?.cancel();
		gridHeightAnimation = null;
		pendingStackResize = true;
	});

	$effect(() => {
		const grid = gridEl;
		if (!grid) return;
		const syncHeight = () => {
			const next = grid.getBoundingClientRect().height;
			layerHeights[layers.length] = next;
			const from = gridHeight;
			gridHeight = next;
			if (!pendingStackResize) return;
			pendingStackResize = false;
			startGridHeightAnimation(from, next, 300);
		};
		const observer = new ResizeObserver(syncHeight);
		observer.observe(grid);
		gridHeight = grid.getBoundingClientRect().height;
		return () => {
			observer.disconnect();
			gridHeightAnimation?.cancel();
			gridHeightAnimation = null;
			gridHeight = 0;
		};
	});

	$effect(() => {
		if (!open || typeof document === 'undefined') return;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = previousOverflow;
		};
	});
</script>

<DrawerPrimitive.Root {open} dismissible={false} shouldScaleBackground={false} closeThreshold={0.3}>
	<DrawerPrimitive.Portal>
		<DrawerPrimitive.Overlay
			data-slot="adaptive-drawer-overlay"
			class="fixed inset-0 z-[119] bg-black/50"
			onclick={() => (layers.length > 1 ? onDismissLayer() : onRequestClose())}
		/>
		<DrawerPrimitive.Content
			data-slot="adaptive-drawer-stack"
			aria-label={topLayer?.title}
			class="fixed inset-x-0 bottom-0 z-[120] mx-auto flex h-auto w-full max-w-[800px] flex-col overscroll-contain bg-transparent p-0 text-sm text-foreground"
		>
			<div bind:this={gridEl} class="grid w-full">
				{#each layers as layer, index (layer.key)}
					{@const depth = Math.max(0, layers.length - 1 - index)}
					<div
						class="col-start-1 row-start-1 w-full origin-top transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
						style:z-index={120 + index}
						style:transform={'translateY(' + -12 * depth + 'px) scale(' + (1 - 0.055 * depth) + ')'}
					>
						<div
							class="h-full w-full"
							in:fly={{ y: '100%', duration: 360, opacity: 1 }}
							out:fly={{ y: '100%', duration: 360, opacity: 1 }}
						>
							<AdaptiveDrawerLayer
								{layer}
								class={layer.height === 'full' ? '' : 'h-full'}
								isTop={index === layers.length - 1}
								{rootDirty}
								{onBack}
								{onRequestClose}
								{onDismissLayer}
								{onDismissRoot}
							>
								{#snippet footer()}
									{@render footerSnippet?.(layer)}
								{/snippet}
								{@render children(layer)}
							</AdaptiveDrawerLayer>
						</div>
					</div>
				{/each}
			</div>
		</DrawerPrimitive.Content>
	</DrawerPrimitive.Portal>
</DrawerPrimitive.Root>
