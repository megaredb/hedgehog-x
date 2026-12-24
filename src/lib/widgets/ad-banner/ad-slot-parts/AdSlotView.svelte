<script lang="ts">
	import type { AdPlacementId, AdSettings } from '$lib/entities/ad';
	import { strings } from '$lib/shared/constants';
	import { resolveAdSlotState, type AdSlotViewer } from './adSlot';
	import AdCustomBanner from './AdCustomBanner.svelte';
	import AdIframeSlot from './AdIframeSlot.svelte';
	import AdRtbSlot from './AdRtbSlot.svelte';

	interface Props {
		placement: AdPlacementId;
		settings: AdSettings | null;
		viewer: AdSlotViewer;
		now: Date;
		class?: string;
		onBannerClick?: (bannerId: string) => void;
	}

	let { placement, settings, viewer, now, class: className = '', onBannerClick }: Props = $props();

	const slot = $derived(resolveAdSlotState(settings, placement, viewer, now));
	const hideForSubscribers = $derived(Boolean(settings?.hideForSubscribers));
</script>

{#if slot.visible && slot.slotConfig}
	<aside
		aria-label={strings.ads.ariaLabel}
		class="w-full overflow-hidden rounded-2xl border border-border/50 bg-card/60 {className}"
		style="min-height: {slot.slotConfig.heightPx}px;"
	>
		{#if slot.slotConfig.provider === 'custom' && slot.customBanner}
			<AdCustomBanner banner={slot.customBanner} {hideForSubscribers} {onBannerClick} />
		{:else if slot.slotConfig.provider === 'yandex_rtb' && slot.rtbContainerId}
			<AdRtbSlot
				containerId={slot.rtbContainerId}
				heightPx={slot.slotConfig.heightPx}
				{hideForSubscribers}
			/>
		{:else if slot.slotConfig.provider === 'external_iframe' && slot.slotConfig.iframeUrl}
			<AdIframeSlot
				iframeUrl={slot.slotConfig.iframeUrl}
				heightPx={slot.slotConfig.heightPx}
				{hideForSubscribers}
			/>
		{/if}
	</aside>
{/if}
