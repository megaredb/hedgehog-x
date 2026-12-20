<script lang="ts">
	import SupportBlock from '$lib/components/support/SupportBlock.svelte';
	import type { SiteSupportSettings } from '$lib/types/site';
	import { strings } from '$lib/constants/strings';

	interface Props {
		support: SiteSupportSettings;
	}

	let { support }: Props = $props();

	// The support page shows every enabled method. On a broadcast, Boosty and
	// bank cards have separate «Показывать на трансляции» switches in admin.
	const broadcastSupport = $derived<SiteSupportSettings>({
		...support,
		boostyEnabled: support.boostyEnabled && support.broadcastBoostyEnabled,
		cards: support.broadcastCardsEnabled ? support.cards : []
	});
	const hasDonationMethod = $derived(
		Boolean(broadcastSupport.boostyEnabled && broadcastSupport.boostyUrl) ||
			Boolean(broadcastSupport.telegramWalletEnabled && broadcastSupport.telegramWalletAddress) ||
			broadcastSupport.wallets.some((wallet) => wallet.enabled && wallet.address) ||
			broadcastSupport.cards.some((card) => card.enabled && (card.number || card.payUrl))
	);
</script>

{#if hasDonationMethod}
	<SupportBlock support={broadcastSupport} compact />
{:else}
	<p class="py-6 text-center text-xs text-muted-foreground">
		{strings.broadcasts.requisitesSoon}
	</p>
{/if}
