<script lang="ts">
	import { CreditCard } from '@lucide/svelte';
	import type { SiteBankCard } from '$lib/shared/types';
	import { bankCardBackground, supportCardNumberLabel } from './supportBlock';

	let { card, onOpen }: { card: SiteBankCard; onOpen: () => void } = $props();
</script>

<button
	type="button"
	onclick={onOpen}
	class="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 text-left transition hover:border-primary/40 hover:bg-muted/40"
>
	<div
		class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
		style={`background: ${bankCardBackground(card)}`}
	>
		<CreditCard class="h-4 w-4" />
	</div>
	<div class="min-w-0">
		<p class="truncate text-xs font-semibold text-foreground">{card.label}</p>
		<p class="truncate font-mono text-[11px] text-muted-foreground">
			{supportCardNumberLabel(card)}
		</p>
	</div>
</button>
