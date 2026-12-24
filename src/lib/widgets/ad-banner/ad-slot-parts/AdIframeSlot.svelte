<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import AdFrameHeader from './AdFrameHeader.svelte';

	interface Props {
		iframeUrl: string;
		heightPx: number;
		hideForSubscribers?: boolean;
	}

	let { iframeUrl, heightPx, hideForSubscribers = false }: Props = $props();
</script>

<div class="flex flex-col">
	<AdFrameHeader
		{hideForSubscribers}
		class="border-b border-border/40 px-3 py-1 text-[10px] text-muted-foreground"
	/>
	<iframe
		src={iframeUrl}
		title={strings.ads.adBlockTitle}
		loading="lazy"
		sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
		referrerpolicy="no-referrer-when-downgrade"
		class="w-full border-0"
		style="height: {heightPx}px;"
	></iframe>
</div>
