<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { Loader2 } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { isTonConnectBusy, type TonWalletConnectStatus } from './ton-wallet-view';

	let {
		status,
		canConnect = false,
		onConnect
	}: {
		status: TonWalletConnectStatus;
		canConnect?: boolean;
		onConnect?: () => void;
	} = $props();

	const busy = $derived(isTonConnectBusy(status));
</script>

<div class="min-w-0 flex-1">
	<div class="flex min-w-0 items-center gap-2">
		<h2 class="truncate text-sm font-semibold">{strings.support.tonCryptoHeading}</h2>
	</div>
	<p class="mt-0.5 truncate text-xs text-muted-foreground">
		<span aria-live="polite">
			{#if status === 'loading'}Загружаем TON Connect…{:else if status === 'opening'}Открываем
				кошелёк…{:else}{strings.support.tonConnectHint}{/if}
		</span>
	</p>
</div>

<Button
	type="button"
	class="h-9 shrink-0 gap-2 rounded-full px-4 text-xs font-semibold shadow-[0_8px_24px_rgba(0,152,234,0.22)]"
	loading={busy}
	disabled={busy || !canConnect}
	onclick={() => onConnect?.()}
>
	{#if busy}<Loader2 class="h-4 w-4 animate-spin" />{/if}
	{strings.support.tonConnectBtn}
</Button>
