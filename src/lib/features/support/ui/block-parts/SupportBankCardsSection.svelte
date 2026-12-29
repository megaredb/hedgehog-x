<script lang="ts">
	import { CreditCard } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import type { SiteBankCard } from '$lib/shared/types';
	import SupportBankCard from './SupportBankCard.svelte';

	let { cards, onOpen }: { cards: SiteBankCard[]; onOpen: (card: SiteBankCard) => void } = $props();

	let copiedCard = $state<string | null>(null);

	async function copyCardNumber(number: string) {
		try {
			await navigator.clipboard.writeText(number.replace(/\s+/g, ''));
		} catch {
			// Clipboard may be restricted.
		}
		copiedCard = number;
		setTimeout(() => (copiedCard = null), 2000);
	}
</script>

{#if cards.length > 0}
	<div class="space-y-3">
		<div class="flex items-center gap-2">
			<CreditCard class="h-5 w-5 text-primary" />
			<h2 class="text-base font-semibold">{strings.support.cardTransferTitle}</h2>
		</div>
		<div class="flex flex-wrap gap-4">
			{#each cards as card, cardIndex (`${card.number}-${card.label}-${card.payUrl}-${cardIndex}`)}
				<SupportBankCard
					{card}
					copied={copiedCard === card.number}
					onOpen={() => onOpen(card)}
					onCopy={() => copyCardNumber(card.number)}
				/>
			{/each}
		</div>
	</div>
{/if}
