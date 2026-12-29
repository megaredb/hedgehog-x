<script lang="ts">
	import { Copy } from '@lucide/svelte';
	import { CryptoIcon } from '$lib/shared/ui/common';
	import { GramIcon, TelegramIcon, WaltIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';
	import type { CryptoNetwork } from '$lib/shared/types';
	import type { SupportCardCenterLogo, SupportCardWalletAction } from './support-card-view';

	let {
		qr = '',
		centerLogo,
		network,
		copyValue = '',
		copyLabel = strings.broadcasts.qrCopyLabel,
		walletAction = null,
		onCopy,
		onOpenWallet
	}: {
		qr?: string;
		centerLogo?: SupportCardCenterLogo;
		network?: CryptoNetwork;
		copyValue?: string;
		copyLabel?: string;
		walletAction?: SupportCardWalletAction | null;
		onCopy?: () => void;
		onOpenWallet?: () => void;
	} = $props();
</script>

<div class="support-card-face support-card-face-front">
	<div class="relative flex items-center justify-center">
		{#if qr}
			<img
				src={qr}
				alt={strings.broadcasts.qrTitle}
				data-guide="support-card-qr"
				class="h-[262px] w-[262px] rounded-[18px] object-contain"
			/>
		{:else}
			<div
				class="flex h-[262px] w-[262px] items-center justify-center rounded-[18px] bg-slate-50 text-xs text-slate-400"
			>
				{strings.broadcasts.qrTitle}
			</div>
		{/if}
		{#if centerLogo}
			<div
				class="pointer-events-none absolute flex h-[52px] w-[52px] items-center justify-center rounded-[14px] bg-white"
			>
				{#if centerLogo === 'gram'}
					<GramIcon size={32} />
				{:else if network}
					<CryptoIcon symbol={network} size={30} kind="network" />
				{/if}
			</div>
		{/if}
	</div>
	{#if copyValue}
		<div class="support-card-actions flex shrink-0 flex-nowrap items-center justify-center gap-1">
			<button
				type="button"
				class="inline-flex min-h-11 items-center justify-center gap-1 rounded-full bg-[#e9f3ff] px-4 py-2 text-[12px] font-semibold text-[#0878e2] sm:text-[13px]"
				onclick={() => onCopy?.()}
			>
				<Copy class="h-4 w-4 shrink-0" />
				{copyLabel}
			</button>
			{#if walletAction}
				<button
					type="button"
					class="inline-flex min-h-11 items-center justify-center gap-1 rounded-full bg-[#0878e2] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#076fce] sm:text-[13px]"
					onclick={() => onOpenWallet?.()}
				>
					{#if walletAction.label === 'Telegram'}
						<TelegramIcon size={14} />
					{:else}
						<WaltIcon size={14} />
					{/if}
					{walletAction.label}
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.support-card-face-front {
		justify-content: flex-end;
		gap: 0;
		padding: 0 6px;
		transform: rotateY(0deg);
	}
	.support-card-actions {
		margin-bottom: 7.35px;
	}
</style>
