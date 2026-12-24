<script lang="ts">
	import { Wallet } from '@lucide/svelte';
	import type { SiteCryptoWallet } from '$lib/shared/types';
	import { strings } from '$lib/shared/constants';
	import { supportWalletTitle } from './card-kit';

	let { wallet, onOpen }: { wallet: SiteCryptoWallet; onOpen: () => void } = $props();
</script>

<button
	type="button"
	onclick={onOpen}
	class="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 text-left transition hover:border-info-500/40 hover:bg-muted/40"
>
	<div
		class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info-500/10 text-info-500"
	>
		<Wallet class="h-4 w-4" />
	</div>
	<div class="min-w-0">
		<p class="truncate text-xs font-semibold text-foreground">
			{supportWalletTitle(wallet)}
		</p>
		<p class="truncate text-[11px] text-muted-foreground">{strings.support.openQrLabel}</p>
	</div>
</button>
