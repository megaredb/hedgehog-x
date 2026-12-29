<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { Trash2, Wallet } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { CRYPTO_NETWORK_COINS, type SiteCryptoWallet } from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import CryptoWalletCard from '$lib/features/support/ui/CryptoWalletCard.svelte';
	import SupportCardModal from '$lib/features/support/ui/SupportCardModal.svelte';
	import CryptoCoinSelect from './CryptoCoinSelect.svelte';
	import CryptoNetworkSelect from './CryptoNetworkSelect.svelte';
	import SiteColorField from './SiteColorField.svelte';
	import {
		applyWalletNetwork,
		buildCryptoPreview,
		createEmptySitePreview,
		type SitePreviewData
	} from './site-page';

	let {
		wallet = $bindable<SiteCryptoWallet>(),
		index,
		onRemove
	}: { wallet: SiteCryptoWallet; index: number; onRemove: () => void } = $props();

	let preview = $state<SitePreviewData>(createEmptySitePreview());
	let previewOpen = $state(false);

	function openCryptoPreview() {
		preview = buildCryptoPreview(wallet);
		previewOpen = true;
	}
</script>

<Card class="gap-0 p-4">
	<div class="mb-4 flex items-start justify-between gap-3">
		<div class="flex min-w-0 items-start gap-2">
			<span
				class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-info-500/10 text-info-500"
				><Wallet size={16} /></span
			>
			<div>
				<p class="text-sm font-semibold">
					{adminStrings.siteCryptoWalletTitle}
				</p>
				<p class="text-xs text-muted-foreground">
					{adminStrings.siteCryptoWalletDesc}
				</p>
			</div>
		</div>
		<div class="flex shrink-0 items-center gap-2">
			<label class="flex items-center gap-2 text-xs text-muted-foreground">
				{adminStrings.siteShowLabel}
				<Switch bind:checked={wallet.enabled} aria-label={adminStrings.siteShowWalletAria} />
			</label>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				class="text-muted-foreground hover:text-destructive"
				onclick={(event) => {
					onRemove();
					notifyAutosave(event.currentTarget as Element);
				}}
				aria-label={adminStrings.siteDeleteWalletAria}
			>
				<Trash2 class="h-4 w-4" />
			</Button>
		</div>
	</div>
	<div class="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
		<div>
			<button
				type="button"
				class="block w-full max-w-[20rem] text-left transition hover:brightness-105"
				onclick={openCryptoPreview}
			>
				<CryptoWalletCard {wallet} />
				<span class="sr-only">{adminStrings.siteOpenWalletPreviewAria}</span>
			</button>
		</div>
		<div class="space-y-3">
			<div class="space-y-1.5">
				<Label>{adminStrings.siteNetworkLabel}</Label>
				<CryptoNetworkSelect
					bind:value={wallet.network}
					onchange={(network) => (wallet.coins = applyWalletNetwork(network, wallet.coins))}
				/>
			</div>
			<div class="space-y-1.5">
				<Label>{adminStrings.siteCoinsLabel}</Label>
				<CryptoCoinSelect
					bind:coins={wallet.coins}
					allowed={CRYPTO_NETWORK_COINS[wallet.network]}
				/>
			</div>
			<div class="space-y-1.5">
				<Label for="wallet-address-{index}">{adminStrings.siteAddressLabel}</Label>
				<Input id="wallet-address-{index}" bind:value={wallet.address} maxlength={255} />
			</div>
			<div class="grid grid-cols-3 gap-2">
				<SiteColorField
					label={adminStrings.siteColor1}
					ariaLabel={adminStrings.siteColor1Aria}
					bind:value={wallet.colorFrom}
				/>
				<SiteColorField
					label={adminStrings.siteColor2}
					ariaLabel={adminStrings.siteColor2Aria}
					bind:value={wallet.colorMid}
				/>
				<SiteColorField
					label={adminStrings.siteColor3}
					ariaLabel={adminStrings.siteColor3Aria}
					bind:value={wallet.colorTo}
				/>
			</div>
		</div>
	</div>
</Card>

<SupportCardModal bind:open={previewOpen} {...preview} />
