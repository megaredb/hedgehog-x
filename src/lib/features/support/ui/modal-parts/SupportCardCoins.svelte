<script lang="ts">
	import { CryptoIcon } from '$lib/shared/ui/common';
	import { CRYPTO_COIN_LABELS, type CryptoCoin } from '$lib/shared/types';

	let { coins = [], light = false }: { coins?: CryptoCoin[]; light?: boolean } = $props();
</script>

{#if coins.length > 0}
	<div class="mt-3 flex flex-wrap items-center justify-center gap-1.5">
		{#each coins as coin (coin)}
			<span
				class="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold {light
					? 'border-slate-900/15 bg-white/40 text-slate-900'
					: 'border-white/25 bg-black/15 text-white'}"
			>
				<CryptoIcon symbol={coin} size={13} />
				{CRYPTO_COIN_LABELS[coin]}
			</span>
		{/each}
	</div>
{/if}
