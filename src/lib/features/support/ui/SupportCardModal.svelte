<script lang="ts">
	import * as Dialog from '$lib/shared/ui/dialog';
	import type { ComponentProps } from 'svelte';
	import { tonWalletState, tonWalletBrand } from '$lib/features/client';
	import type { CryptoCoin, CryptoNetwork } from '$lib/shared/types';
	import { strings } from '$lib/shared/constants';
	import {
		SupportCardCoins,
		SupportCardFlip,
		SupportCardMarquee,
		SupportSheetModal,
		buildSupportCardQrDataUrl,
		compactCardValue,
		groupCardValue,
		isTonCardTarget,
		supportCardBackground,
		supportCardWalletAction
	} from './modal-parts';

	let {
		open = $bindable(false),
		qrValue = '',
		copyValue = '',
		copyLabel = strings.broadcasts.qrCopyLabel,
		title = strings.broadcasts.qrTitle,
		hint = strings.broadcasts.qrHint,
		colorFrom = '#0b84ff',
		colorTo = '#087cf5',
		colorMid,
		colorEnd,
		accent = '#55b7ff',
		flat = false,
		light = false,
		marqueeRepeat = 2,
		coins = [],
		centerLogo,
		network,
		portalProps,
		modal = true
	}: {
		open?: boolean;
		qrValue?: string;
		copyValue?: string;
		copyLabel?: string;
		title?: string;
		hint?: string;
		colorFrom?: string;
		colorTo?: string;
		colorMid?: string;
		colorEnd?: string;
		accent?: string;
		flat?: boolean;
		light?: boolean;
		marqueeRepeat?: number;
		coins?: CryptoCoin[];
		centerLogo?: 'gram' | 'network';
		network?: CryptoNetwork;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
		modal?: boolean;
	} = $props();

	let rotation = $state(0);
	let qr = $state('');

	const compactValue = $derived(compactCardValue(copyValue));
	const groups = $derived(groupCardValue(compactValue));
	const formatted = $derived(groups.join(' '));
	const walletBrand = $derived(tonWalletBrand(tonWalletState.appName));
	const tonTarget = $derived(isTonCardTarget(centerLogo, network));
	const walletAction = $derived(
		supportCardWalletAction({
			tonTarget,
			connected: tonWalletState.connected,
			compactValue,
			brand: walletBrand
		})
	);
	const sheetBackground = $derived(
		supportCardBackground({ flat, colorFrom, colorTo, colorMid, colorEnd, accent })
	);

	$effect(() => {
		if (open) {
			rotation = 0;
			if (qrValue) qr = buildSupportCardQrDataUrl(qrValue);
		}
	});

	function openWalletApp() {
		if (walletAction) window.location.href = walletAction.href;
	}

	async function copyValueToClipboard() {
		try {
			await navigator.clipboard.writeText(compactValue);
		} catch {
			// Clipboard may be restricted.
		}
		rotation += 180;
	}
</script>

<SupportSheetModal bind:open {portalProps} {modal} background={sheetBackground} {light}>
	<Dialog.Title class="sr-only">{title}</Dialog.Title>
	<Dialog.Description class="sr-only">{hint}</Dialog.Description>

	<div class="support-card-stage relative mx-auto w-[320px] max-w-full">
		<div class="relative mx-auto h-[355px] w-[320px] max-w-full">
			<SupportCardMarquee active={open} text={formatted} repetitions={marqueeRepeat} {light} />
			<SupportCardFlip
				{rotation}
				{qr}
				{centerLogo}
				{network}
				{copyValue}
				{copyLabel}
				{groups}
				{walletAction}
				onCopy={copyValueToClipboard}
				onShowQr={() => (rotation += 180)}
				onOpenWallet={openWalletApp}
			/>
		</div>

		<SupportCardCoins {coins} {light} />

		<p
			class="mx-auto mt-2 max-w-[340px] text-center text-sm leading-5 {light
				? 'text-slate-800'
				: 'text-white'}"
		>
			{hint}
		</p>
	</div>
</SupportSheetModal>

<style>
	@media (orientation: landscape) and (max-height: 500px) {
		.support-card-stage {
			zoom: 0.68;
		}
	}
</style>
