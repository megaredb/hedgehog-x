<script lang="ts">
	import { yandexRtbInnerHeightPx } from './adSlot';
	import AdFrameHeader from './AdFrameHeader.svelte';

	interface Props {
		containerId: string;
		heightPx: number;
		hideForSubscribers?: boolean;
	}

	let { containerId, heightPx, hideForSubscribers = false }: Props = $props();
</script>

<div class="p-2">
	<AdFrameHeader {hideForSubscribers} class="mb-1 px-1 text-[10px] text-muted-foreground" />
	<div id={containerId} style="min-height: {yandexRtbInnerHeightPx(heightPx)}px;"></div>
</div>
