<script lang="ts">
	import { CryptoIcon } from '$lib/shared/ui/common';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { CRYPTO_COIN_LABELS, type CryptoCoin } from '$lib/shared/types';
	import SiteOptionButton from './SiteOptionButton.svelte';
	import { toggleSiteCryptoCoin } from './site-page';

	let {
		coins = $bindable<CryptoCoin[]>([]),
		allowed = ['ton', 'eth', 'btc', 'usdt', 'trx', 'xaut'] as CryptoCoin[]
	}: { coins?: CryptoCoin[]; allowed?: CryptoCoin[] } = $props();

	const allOptions = Object.entries(CRYPTO_COIN_LABELS).map(([type, label]) => ({
		type: type as CryptoCoin,
		label
	}));
	const options = $derived(allOptions.filter((option) => allowed.includes(option.type)));

	function toggle(type: CryptoCoin, target?: EventTarget | null) {
		const next = toggleSiteCryptoCoin(coins, type);
		if (next === coins) return;
		coins = next;
		notifyAutosave(target);
	}
</script>

<div class="flex flex-wrap gap-1">
	{#each options as option (option.type)}
		{@const selected = coins.includes(option.type)}
		<SiteOptionButton
			shape="chip"
			{selected}
			label={option.label}
			pressed={selected}
			onclick={(event) => toggle(option.type, event.currentTarget)}
		>
			<CryptoIcon symbol={option.type} size={14} />
			{option.label}
		</SiteOptionButton>
	{/each}
</div>
