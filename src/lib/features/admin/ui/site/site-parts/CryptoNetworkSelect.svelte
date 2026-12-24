<script lang="ts">
	import { CryptoIcon } from '$lib/shared/ui/common';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { CRYPTO_NETWORK_LABELS, type CryptoNetwork } from '$lib/shared/types';
	import SiteOptionButton from './SiteOptionButton.svelte';

	let {
		value = $bindable<CryptoNetwork>('ton'),
		onchange
	}: { value?: CryptoNetwork; onchange?: (network: CryptoNetwork) => void } = $props();

	const options = Object.entries(CRYPTO_NETWORK_LABELS).map(([type, label]) => ({
		type: type as CryptoNetwork,
		label
	}));
</script>

<div class="flex flex-wrap gap-1">
	{#each options as option (option.type)}
		<SiteOptionButton
			selected={value === option.type}
			label={option.label}
			onclick={(event) => {
				value = option.type;
				onchange?.(option.type);
				notifyAutosave(event.currentTarget);
			}}
		>
			<CryptoIcon symbol={option.type} size={16} kind="network" />
		</SiteOptionButton>
	{/each}
</div>
