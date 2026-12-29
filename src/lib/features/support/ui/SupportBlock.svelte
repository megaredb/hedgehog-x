<script lang="ts">
	import BoostySupportModal from '$lib/features/support/ui/BoostySupportModal.svelte';
	import SupportCardModal from '$lib/features/support/ui/SupportCardModal.svelte';
	import TonWalletConnect from '$lib/features/support/ui/TonWalletConnect.svelte';
	import {
		DEFAULT_SUPPORT_SETTINGS,
		type SiteBankCard,
		type SiteCryptoWallet,
		type SiteSupportSettings
	} from '$lib/shared/types';
	import {
		EMPTY_SUPPORT_PAYMENT,
		SupportBankCardsSection,
		SupportBoostySection,
		SupportCompactBlock,
		SupportCryptoSection,
		SupportTelegramSection,
		bankCardPayment,
		hasSupportWallet,
		supportSections,
		telegramWalletPayment,
		walletPayment,
		type SupportPaymentData
	} from '$lib/features/support/ui/block-parts';

	let {
		support = DEFAULT_SUPPORT_SETTINGS,
		tonConnectManifestUrl = '',
		showTonConnect = false,
		compact = false
	}: {
		support?: SiteSupportSettings;
		tonConnectManifestUrl?: string;
		showTonConnect?: boolean;
		compact?: boolean;
	} = $props();

	const sections = $derived(supportSections(support));
	const showTonConnectBlock = $derived(showTonConnect && hasSupportWallet(support));

	let paymentOpen = $state(false);
	let boostyOpen = $state(false);
	let payment = $state<SupportPaymentData>({ ...EMPTY_SUPPORT_PAYMENT });

	function openTelegramWallet() {
		if (!support.telegramWalletAddress) return;
		payment = telegramWalletPayment(support.telegramWalletAddress);
		paymentOpen = true;
	}

	function openWallet(wallet: SiteCryptoWallet) {
		payment = walletPayment(wallet);
		paymentOpen = true;
	}

	function openBankCard(card: SiteBankCard) {
		payment = bankCardPayment(card);
		paymentOpen = true;
	}
</script>

{#if compact}
	<SupportCompactBlock
		{support}
		onBoosty={() => (boostyOpen = true)}
		onTelegram={openTelegramWallet}
		onWallet={openWallet}
		onCard={openBankCard}
	/>
{:else}
	<div class="@container space-y-10">
		<!-- TON Connect wallet login -->
		{#if showTonConnectBlock}
			<div data-guide="ton-wallet-connect">
				<TonWalletConnect manifestUrl={tonConnectManifestUrl} />
			</div>
		{/if}

		<!-- Boosty, Telegram and crypto -->
		<div class="grid grid-cols-1 gap-8 @lg:grid-cols-2 @3xl:grid-cols-3" data-guide="support-ways">
			{#if sections.boosty}
				<SupportBoostySection
					title={support.boostyTitle}
					description={support.boostyDescription}
					caption={support.boostyCardLabel}
					onOpen={() => (boostyOpen = true)}
				/>
			{/if}
			{#if sections.telegram}
				<SupportTelegramSection onOpen={openTelegramWallet} />
			{/if}
			<SupportCryptoSection wallets={sections.wallets} onOpen={openWallet} />
		</div>

		<!-- Bank cards -->
		<SupportBankCardsSection cards={sections.cards} onOpen={openBankCard} />
	</div>
{/if}

<SupportCardModal bind:open={paymentOpen} {...payment} />
<BoostySupportModal
	bind:open={boostyOpen}
	title={support.boostyTitle}
	description={support.boostyDescription}
	boostyUrl={support.boostyUrl}
/>
