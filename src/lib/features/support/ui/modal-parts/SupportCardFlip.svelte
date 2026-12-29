<script lang="ts">
	import SupportCardFront from './SupportCardFront.svelte';
	import SupportCardBack from './SupportCardBack.svelte';
	import { strings } from '$lib/shared/constants';
	import type { CryptoNetwork } from '$lib/shared/types';
	import type { SupportCardCenterLogo, SupportCardWalletAction } from './support-card-view';

	let {
		rotation = 0,
		qr = '',
		centerLogo,
		network,
		copyValue = '',
		copyLabel = strings.broadcasts.qrCopyLabel,
		groups = [],
		walletAction = null,
		onCopy,
		onShowQr,
		onOpenWallet
	}: {
		rotation?: number;
		qr?: string;
		centerLogo?: SupportCardCenterLogo;
		network?: CryptoNetwork;
		copyValue?: string;
		copyLabel?: string;
		groups?: string[];
		walletAction?: SupportCardWalletAction | null;
		onCopy?: () => void;
		onShowQr?: () => void;
		onOpenWallet?: () => void;
	} = $props();
</script>

<div class="support-card-flip-container absolute top-1/2 left-1/2">
	<div class="support-card-flip-inner" style={`transform: rotateY(${rotation}deg)`}>
		<SupportCardFront
			{qr}
			{centerLogo}
			{network}
			{copyValue}
			{copyLabel}
			{walletAction}
			{onCopy}
			{onOpenWallet}
		/>
		<SupportCardBack {groups} {onShowQr} />
	</div>
</div>

<style>
	.support-card-flip-container {
		width: 280px;
		height: 315px;
		perspective: 1200px;
		transform: translate(-50%, -50%);
		z-index: 2;
	}
	.support-card-flip-inner {
		position: relative;
		width: 100%;
		height: 100%;
		transform-style: preserve-3d;
		-webkit-transform-style: preserve-3d;
		transition: transform 0.8s cubic-bezier(0.22, 0.68, 0, 1);
	}
	:global(html[data-reduce-motion='true']) .support-card-flip-inner {
		transition: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.support-card-flip-inner {
			transition: none;
		}
	}
	:global(.support-card-face) {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		padding: 6px;
		border-radius: 32px;
		background: #fff;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}
</style>
