<script lang="ts">
	import { CreditCard } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import type { SiteBankCard } from '$lib/shared/types';
	import { bankCardBackground, supportCardTitle } from './supportBlock';

	let {
		card,
		copied = false,
		onOpen,
		onCopy
	}: { card: SiteBankCard; copied?: boolean; onOpen: () => void; onCopy: () => void } = $props();
</script>

<div class="w-full sm:w-80">
	<div
		class="relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl p-5 text-white shadow-lg"
		style={`background: ${bankCardBackground(card)}`}
	>
		<button
			type="button"
			class="absolute inset-0 z-0 cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
			onclick={onOpen}
			aria-label={strings.support.openQrCardAria(supportCardTitle(card))}
		></button>
		<div class="pointer-events-none relative z-10 flex items-start justify-between gap-3">
			<span class="text-sm font-extrabold tracking-[0.12em]">{card.brand}</span>
			<CreditCard class="h-5 w-5 text-white/60" />
		</div>
		<div class="pointer-events-none absolute inset-x-5 bottom-5 z-10">
			<p class="text-[10px] font-semibold tracking-[0.16em] text-white/65 uppercase">
				{card.label}
			</p>
			{#if card.number}
				<button
					type="button"
					class="pointer-events-auto relative z-20 mt-1 block max-w-full cursor-pointer truncate text-left font-mono text-[13px] tracking-[0.05em] whitespace-nowrap text-white select-all sm:text-[14px] xl:text-[15px]"
					onclick={onCopy}
				>
					<span class="sr-only">{strings.support.copyCardLabel}</span>
					{#if copied}
						{strings.support.copied}
					{:else}
						{card.number}
					{/if}
				</button>
			{:else}
				<p class="mt-1 font-mono text-[13px] text-white">—</p>
			{/if}
		</div>
	</div>
</div>
