<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { Check, Copy, Loader2, LogOut } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { shortTonAddress } from './ton-wallet-view';

	let {
		address,
		appLabel,
		networkLabel,
		verified,
		verifying = false,
		opening = false,
		copied = false,
		onVerify,
		onCopy,
		onDisconnect
	}: {
		address: string;
		appLabel: string;
		networkLabel: string;
		verified: boolean;
		verifying?: boolean;
		opening?: boolean;
		copied?: boolean;
		onVerify?: () => void;
		onCopy?: () => void;
		onDisconnect?: () => void;
	} = $props();

	const shortAddress = $derived(shortTonAddress(address));
</script>

<div class="min-w-0 flex-1">
	<div class="flex min-w-0 items-center gap-2">
		<h2 class="truncate text-sm font-semibold">{strings.support.tonConnectedHeading}</h2>
		<span
			class={verified
				? 'hidden shrink-0 items-center gap-1 rounded-full border border-success-600/20 bg-success-500/10 px-2 py-0.5 text-[9px] font-semibold text-success-700 sm:inline-flex dark:border-success-400/20 dark:text-success-400'
				: 'hidden shrink-0 items-center gap-1 rounded-full border border-warning-600/20 bg-warning-500/10 px-2 py-0.5 text-[9px] font-semibold text-warning-700 sm:inline-flex dark:border-warning-400/20 dark:text-warning-400'}
		>
			<span
				class={verified
					? 'h-1 w-1 rounded-full bg-success-500 dark:bg-success-400'
					: 'h-1 w-1 rounded-full bg-warning-500 dark:bg-warning-400'}
			></span>
			{verified ? strings.support.tonVerified : strings.support.tonNotVerified}
		</span>
	</div>
	<p class="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
		<span class="font-mono font-medium text-foreground/90">{shortAddress}</span>
		<span class="truncate">· {appLabel} · {networkLabel}</span>
	</p>
</div>

<div class="flex shrink-0 items-center gap-1">
	{#if !verified}
		<Button
			type="button"
			variant="outline"
			size="sm"
			class="h-8 gap-1 px-2 text-[11px]"
			disabled={verifying || opening}
			onclick={() => onVerify?.()}
		>
			{#if verifying}<Loader2 class="h-3.5 w-3.5 animate-spin" />{/if}
			{strings.support.tonVerifyBtn}
		</Button>
	{/if}
	<Button
		type="button"
		variant="ghost"
		size="icon"
		class="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
		onclick={() => onCopy?.()}
		aria-label={strings.broadcasts.qrCopyAddressLabel}
		title={copied ? strings.share.copied : strings.broadcasts.qrCopyAddressLabel}
	>
		{#if copied}<Check class="h-4 w-4" />{:else}<Copy class="h-4 w-4" />{/if}
	</Button>

	<Button
		type="button"
		variant="ghost"
		size="icon"
		class="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive"
		onclick={() => onDisconnect?.()}
		aria-label={strings.support.tonDisconnectAria}
		title={strings.support.tonDisconnectAria}
	>
		<LogOut class="h-4 w-4" />
	</Button>
</div>
