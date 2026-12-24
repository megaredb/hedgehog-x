<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import type { AdPlacementId, AdSettings } from '$lib/entities/ad';
	import { trackEvent } from '$lib/features/client';
	import {
		AdSlotView,
		resolveAdSlotState,
		scheduleYandexRtb,
		type AdSlotViewer,
		type YandexRtbDocument,
		type YandexRtbWindow
	} from './ad-slot-parts';

	interface Props {
		placement: AdPlacementId;
		class?: string;
	}

	let { placement, class: className = '' }: Props = $props();

	// Ticks once a minute so schedules and weighted rotation stay fresh without a reload.
	let now = $state(new Date());

	const settings = $derived((page.data.ads as AdSettings | undefined) ?? null);
	const viewer = $derived<AdSlotViewer>({
		subscriptionActive: Boolean(page.data.subscriptionActive),
		isAdmin: Boolean(page.data.isAdmin)
	});
	const slot = $derived(resolveAdSlotState(settings, placement, viewer, now));

	onMount(() => {
		const timer = setInterval(() => {
			now = new Date();
		}, 30_000);
		return () => clearInterval(timer);
	});

	// Queue one RTB render per visible container; a later schedule window or changed
	// block id re-creates the slot and queues a fresh render.
	let scheduledRtbContainerId = '';
	$effect(() => {
		if (
			!slot.visible ||
			!slot.slotConfig ||
			slot.slotConfig.provider !== 'yandex_rtb' ||
			!slot.slotConfig.yandexBlockId
		) {
			scheduledRtbContainerId = '';
			return;
		}
		if (scheduledRtbContainerId === slot.rtbContainerId) return;
		scheduledRtbContainerId = slot.rtbContainerId;
		scheduleYandexRtb(
			window as unknown as YandexRtbWindow,
			document as unknown as YandexRtbDocument,
			slot.slotConfig.yandexBlockId,
			slot.rtbContainerId
		);
	});

	function handleBannerClick(bannerId: string) {
		trackEvent('ad_click', { placement, provider: 'custom', bannerId });
	}
</script>

<AdSlotView
	{placement}
	{settings}
	{viewer}
	{now}
	class={className}
	onBannerClick={handleBannerClick}
/>
