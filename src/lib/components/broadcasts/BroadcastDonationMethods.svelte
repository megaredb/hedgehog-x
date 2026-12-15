<script lang="ts">
	import TelegramWalletCard from '$lib/components/support/TelegramWalletCard.svelte';
	import CryptoWalletCard from '$lib/components/support/CryptoWalletCard.svelte';
	import type { SiteCryptoWallet, SiteSupportSettings } from '$lib/types/site';
	import { strings } from '$lib/constants/strings';

	interface Props {
		support: SiteSupportSettings;
		onTelegramDonate: () => void;
		onCryptoDonate: (wallet: SiteCryptoWallet) => void;
	}

	let { support, onTelegramDonate, onCryptoDonate }: Props = $props();

	const wallets = $derived(support.wallets.filter((wallet) => wallet.enabled && wallet.address));
</script>

<div class="space-y-3">
	{#if support.telegramWalletEnabled && support.telegramWalletAddress}
		<button
			type="button"
			class="block w-full text-left transition hover:brightness-105"
			onclick={onTelegramDonate}
		>
			<span class="sr-only">{strings.broadcasts.openTelegramWalletSr}</span>
			<TelegramWalletCard />
		</button>
	{/if}
	{#each wallets as wallet (wallet.network + wallet.address)}
		<button
			type="button"
			class="block w-full text-left transition hover:brightness-105"
			onclick={() => onCryptoDonate(wallet)}
		>
			<span class="sr-only">{strings.broadcasts.openWalletQrSr}</span>
			<CryptoWalletCard {wallet} />
		</button>
	{/each}
	{#if !(support.telegramWalletEnabled && support.telegramWalletAddress) && wallets.length === 0}
		<p class="py-6 text-center text-xs text-muted-foreground">
			{strings.broadcasts.requisitesSoon}
		</p>
	{/if}
</div>
