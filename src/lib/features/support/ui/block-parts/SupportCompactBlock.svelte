<script lang="ts">
	import type { SiteBankCard, SiteCryptoWallet, SiteSupportSettings } from '$lib/shared/types';
	import SupportCompactBoostyTile from './SupportCompactBoostyTile.svelte';
	import SupportCompactCardTile from './SupportCompactCardTile.svelte';
	import SupportCompactTelegramTile from './SupportCompactTelegramTile.svelte';
	import SupportCompactWalletTile from './SupportCompactWalletTile.svelte';
	import { supportSections } from './supportBlock';

	let {
		support,
		onBoosty,
		onTelegram,
		onWallet,
		onCard
	}: {
		support: SiteSupportSettings;
		onBoosty: () => void;
		onTelegram: () => void;
		onWallet: (wallet: SiteCryptoWallet) => void;
		onCard: (card: SiteBankCard) => void;
	} = $props();

	const sections = $derived(supportSections(support));
</script>

<div class="space-y-3">
	{#if sections.boosty}
		<SupportCompactBoostyTile
			title={support.boostyTitle}
			description={support.boostyDescription}
			onOpen={onBoosty}
		/>
	{/if}

	<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
		{#if sections.telegram}
			<SupportCompactTelegramTile onOpen={onTelegram} />
		{/if}
		{#each sections.cards as card, cardIndex (`compact-card-${card.number}-${cardIndex}`)}
			<SupportCompactCardTile {card} onOpen={() => onCard(card)} />
		{/each}
		{#each sections.wallets as wallet, walletIndex (`compact-wallet-${wallet.network}-${walletIndex}`)}
			<SupportCompactWalletTile {wallet} onOpen={() => onWallet(wallet)} />
		{/each}
	</div>
</div>
