<script lang="ts">
	import type { Snippet } from 'svelte';
	import DrawerBase from './drawer-base.svelte';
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
		footer?: Snippet;
		class?: string;
	}

	let {
		layer,
		isTop,
		rootDirty,
		onBack,
		onRequestClose,
		onDismissLayer,
		onDismissRoot,
		children,
		footer,
		class: className = ''
	}: Props = $props();
</script>

<DrawerBase
	title={layer.title}
	description={layer.description}
	height={layer.height ?? 'auto'}
	showCloseButton={layer.showCloseButton !== false}
	stickyFooter={layer.stickyFooter !== false}
	canGoBack={isTop && layer.canGoBack}
	{onBack}
	onClose={onRequestClose}
	swipeDismissible={isTop && !layer.disableSwipeClose}
	onSwipeClose={() => (layer.isRootLayer ? onDismissRoot() : onDismissLayer())}
	confirmSwipeClose={layer.isRootLayer && rootDirty}
	closeOnEscape={isTop}
	autofocus={isTop}
	ariaHidden={!isTop}
	inert={!isTop}
	dataSlot="adaptive-drawer-layer"
	dataDepth={layer.isRootLayer ? 0 : 1}
	class={className}
	{footer}
>
	{@render children()}
</DrawerBase>
