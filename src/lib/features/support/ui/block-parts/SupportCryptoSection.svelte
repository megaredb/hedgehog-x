<script lang="ts">
	import { Wallet } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import type { SiteCryptoWallet } from '$lib/shared/types';
	import CryptoWalletCard from '../CryptoWalletCard.svelte';

	let {
		wallets,
		onOpen
	}: { wallets: SiteCryptoWallet[]; onOpen: (wallet: SiteCryptoWallet) => void } = $props();
</script>

{#if wallets.length > 0}
	<section class="min-w-0">
		<div class="mb-3 flex items-center gap-2">
			<Wallet class="h-5 w-5 text-info-500" />
			<h2 class="text-base font-semibold">{strings.support.cryptoTitle}</h2>
		</div>
		<div class="space-y-4">
			{#each wallets as wallet, walletIndex (`${wallet.network}-${wallet.address}-${walletIndex}`)}
				<button
					type="button"
					onclick={() => onOpen(wallet)}
					class="block w-full text-left transition hover:brightness-105"
				>
					<span class="sr-only">{strings.broadcasts.openWalletQrSr}</span>
					<CryptoWalletCard {wallet} />
				</button>
			{/each}
		</div>
	</section>
{/if}
