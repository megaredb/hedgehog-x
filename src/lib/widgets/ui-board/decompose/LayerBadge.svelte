<script lang="ts">
	import type { Layer } from './types';

	interface Props {
		layer: Layer;
		class?: string;
	}

	let { layer, class: className = '' }: Props = $props();
</script>

<span class="dc-layer {className}" data-layer={layer}>{layer}</span>
