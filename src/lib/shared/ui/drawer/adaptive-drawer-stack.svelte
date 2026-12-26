<script lang="ts">
	import { fly } from 'svelte/transition';
	import type { Snippet } from 'svelte';
	import { strings } from '$lib/shared/constants';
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

	$effect(() => {
		if (!open || typeof document === 'undefined') return;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = previousOverflow;
		};
	});
</script>

{#if open}
	<div class="fixed inset-0 z-[120]" data-slot="adaptive-drawer-stack">
		<button
			type="button"
			class="absolute inset-0 size-full cursor-default bg-black/50"
			aria-label={strings.common.close}
			onclick={onRequestClose}
		></button>
		<div class="pointer-events-none absolute inset-0">
			{#each layers as layer, index (layer.key)}
				{@const depth = Math.max(0, layers.length - 1 - index)}
				<div
					class="pointer-events-none absolute inset-x-0 bottom-0 flex origin-bottom justify-center transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
					style:z-index={120 + index}
					style:transform={'translateY(' + -8 * depth + 'px) scale(' + (1 - 0.055 * depth) + ')'}
				>
					<div
						class="pointer-events-auto flex w-full max-w-[800px] justify-center"
						in:fly={{ y: '100%', duration: 260, opacity: 1 }}
						out:fly={{ y: '100%', duration: 220, opacity: 1 }}
					>
						<AdaptiveDrawerLayer
							{layer}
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
	</div>
{/if}
