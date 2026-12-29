<script lang="ts">
	import { CreditCard, Plus, Wallet } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { CRYPTO_NETWORK_COLORS } from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import { Switch } from '$lib/shared/ui/switch';
	import SupportBankCard from './SupportBankCard.svelte';
	import SupportBoostyBlock from './SupportBoostyBlock.svelte';
	import SupportTelegramBlock from './SupportTelegramBlock.svelte';
	import SupportWalletCard from './SupportWalletCard.svelte';
	import type { SiteSupportState } from './site-page';

	let { support = $bindable<SiteSupportState>() }: { support: SiteSupportState } = $props();

	const walletIndexes = $derived(support.wallets.map((_, index) => index));
	const cardIndexes = $derived(support.cards.map((_, index) => index));

	/** Structural edits (add/remove a row) fire no input event, so the form needs a nudge. */
	function addWallet(event: MouseEvent) {
		support.wallets = [
			...support.wallets,
			{
				enabled: true,
				network: 'ton',
				coins: ['ton'],
				address: '',
				qrUrl: '',
				colorFrom: CRYPTO_NETWORK_COLORS.ton.card,
				colorMid: CRYPTO_NETWORK_COLORS.ton.card,
				colorTo: CRYPTO_NETWORK_COLORS.ton.card
			}
		];
		notifyAutosave(event.currentTarget as Element);
	}

	function addCard(event: MouseEvent) {
		support.cards = [
			...support.cards,
			{
				enabled: true,
				brand: '',
				label: '',
				number: '',
				payUrl: '',
				qrUrl: '',
				colorFrom: '#0f172a',
				colorMid: '#1e3a8a',
				colorTo: '#312e81'
			}
		];
		notifyAutosave(event.currentTarget as Element);
	}
</script>

<div class="space-y-4">
	<SupportBoostyBlock bind:support />
	<SupportTelegramBlock bind:support />

	<div class="space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex items-center gap-2">
				<Wallet class="h-4 w-4 text-info-500" />
				<div>
					<p class="text-sm font-semibold">{adminStrings.siteCryptoTitle}</p>
					<p class="text-xs text-muted-foreground">
						{adminStrings.siteCryptoDesc}
					</p>
				</div>
			</div>
			<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={addWallet}>
				<Plus class="h-4 w-4" />
				{adminStrings.siteAddWalletBtn}
			</Button>
		</div>

		{#if support.wallets.length === 0}
			<p class="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
				{adminStrings.siteNoWallets}
			</p>
		{/if}

		{#each walletIndexes as index (index)}
			<SupportWalletCard
				bind:wallet={support.wallets[index]}
				{index}
				onRemove={() => (support.wallets = support.wallets.filter((_, i) => i !== index))}
			/>
		{/each}
	</div>

	<div class="space-y-3">
		<div class="flex items-center justify-between gap-3">
			<div class="flex items-center gap-2">
				<CreditCard class="h-4 w-4 text-primary" />
				<div>
					<p class="text-sm font-semibold">{adminStrings.siteCardTransferTitle}</p>
					<p class="text-xs text-muted-foreground">
						{adminStrings.siteCardTransferDesc}
					</p>
				</div>
			</div>
			<div class="flex flex-wrap items-center gap-3">
				<label class="flex items-center gap-2 text-xs text-muted-foreground">
					{adminStrings.siteBroadcastVisibilityLabel}
					<Switch
						bind:checked={support.broadcastCardsEnabled}
						aria-label={adminStrings.siteBroadcastCardsAria}
					/>
				</label>
				<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={addCard}>
					<Plus class="h-4 w-4" />
					{adminStrings.siteAddCardBtn}
				</Button>
			</div>
		</div>

		{#if support.cards.length === 0}
			<p class="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
				{adminStrings.siteNoCards}
			</p>
		{/if}

		{#each cardIndexes as index (index)}
			<SupportBankCard
				bind:card={support.cards[index]}
				{index}
				onRemove={() => (support.cards = support.cards.filter((_, i) => i !== index))}
			/>
		{/each}
	</div>
</div>
