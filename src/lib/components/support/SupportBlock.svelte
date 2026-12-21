<script lang="ts">
	import { CreditCard, ExternalLink, Wallet } from '@lucide/svelte';
	import BoostyIcon from '$lib/components/ui/brand-icons/BoostyIcon.svelte';
	import TelegramIcon from '$lib/components/ui/brand-icons/TelegramIcon.svelte';
	import TelegramWalletCard from '$lib/components/support/TelegramWalletCard.svelte';
	import CryptoWalletCard from '$lib/components/support/CryptoWalletCard.svelte';
	import BoostySupportCard from '$lib/components/support/BoostySupportCard.svelte';
	import BoostySupportModal from '$lib/components/support/BoostySupportModal.svelte';
	import TonWalletConnect from '$lib/components/support/TonWalletConnect.svelte';
	import SupportCardModal from '$lib/components/support/SupportCardModal.svelte';
	import { strings } from '$lib/constants/strings';
	import {
		CRYPTO_NETWORK_COLORS,
		CRYPTO_NETWORK_LABELS,
		DEFAULT_SUPPORT_SETTINGS,
		type CryptoCoin,
		type SiteSupportSettings
	} from '$lib/types/site';

	let {
		support = DEFAULT_SUPPORT_SETTINGS,
		tonConnectManifestUrl = '',
		showTonConnect = false,
		compact = false
	}: {
		support?: SiteSupportSettings;
		tonConnectManifestUrl?: string;
		showTonConnect?: boolean;
		compact?: boolean;
	} = $props();

	const hasSupportWallet = $derived(
		Boolean(support.telegramWalletEnabled && support.telegramWalletAddress.trim()) ||
			support.wallets.some((wallet) => wallet.enabled && wallet.address.trim())
	);

	type PaymentData = {
		qrValue: string;
		copyValue: string;
		copyLabel: string;
		title: string;
		hint: string;
		colorFrom: string;
		colorTo: string;
		colorMid?: string;
		colorEnd?: string;
		accent: string;
		flat?: boolean;
		light?: boolean;
		marqueeRepeat?: number;
		coins?: CryptoCoin[];
		centerLogo?: 'gram' | 'network';
		network?: import('$lib/types/site').CryptoNetwork;
	};

	const telegramColors = {
		from: '#0b84ff',
		mid: '#2d9cff',
		end: '#087cf5',
		accent: '#55b7ff'
	};

	let copiedCard = $state<string | null>(null);
	let paymentOpen = $state(false);
	let boostyOpen = $state(false);
	let payment = $state<PaymentData>({
		qrValue: '',
		copyValue: '',
		copyLabel: strings.broadcasts.qrCopyLabel,
		title: strings.broadcasts.qrTitle,
		hint: strings.broadcasts.qrHint,
		colorFrom: '#0b84ff',
		colorTo: '#087cf5',
		accent: '#55b7ff'
	});

	async function copyCardNumber(number: string) {
		try {
			await navigator.clipboard.writeText(number.replace(/\s+/g, ''));
		} catch {
			// Clipboard may be restricted.
		}
		copiedCard = number;
		setTimeout(() => (copiedCard = null), 2000);
	}

	function openTelegramWallet() {
		if (!support.telegramWalletAddress) return;
		payment = {
			qrValue: support.telegramWalletAddress,
			copyValue: support.telegramWalletAddress,
			copyLabel: strings.broadcasts.qrCopyAddressLabel,
			title: 'Telegram',
			hint: strings.broadcasts.qrAddressHint,
			colorFrom: telegramColors.from,
			colorMid: telegramColors.mid,
			colorEnd: telegramColors.end,
			colorTo: telegramColors.mid,
			accent: telegramColors.accent,
			marqueeRepeat: 2,
			centerLogo: 'gram'
		};
		paymentOpen = true;
	}

	function openWallet(wallet: (typeof support.wallets)[number]) {
		const palette = CRYPTO_NETWORK_COLORS[wallet.network];
		payment = {
			qrValue: wallet.address,
			copyValue: wallet.address,
			copyLabel: strings.broadcasts.qrCopyAddressLabel,
			title: CRYPTO_NETWORK_LABELS[wallet.network],
			hint: strings.broadcasts.qrWalletHint,
			colorFrom: wallet.colorFrom || palette.card,
			colorMid: wallet.colorMid || palette.card,
			colorTo: wallet.colorTo || palette.card,
			accent: palette.accent,
			flat: true,
			light: true,
			marqueeRepeat: 2,
			coins: wallet.coins,
			centerLogo: 'network',
			network: wallet.network
		};
		paymentOpen = true;
	}

	function openBankCard(card: (typeof support.cards)[number]) {
		payment = {
			qrValue: card.payUrl || card.number,
			copyValue: card.number,
			copyLabel: strings.support.copyCardLabel,
			title: card.label || strings.support.bankCardFallback,
			hint: strings.support.copyCardHint,
			colorFrom: card.colorFrom || '#0f172a',
			colorMid: card.colorMid || card.colorTo || '#1e3a8a',
			colorTo: card.colorTo || '#312e81',
			accent: card.colorTo || '#312e81',
			marqueeRepeat: 3
		};
		paymentOpen = true;
	}
</script>

{#if compact}
	<div class="space-y-3">
		{#if support.boostyEnabled && support.boostyUrl}
			<button
				type="button"
				onclick={() => (boostyOpen = true)}
				class="group flex w-full items-center justify-between rounded-xl border border-border/60 bg-card p-3 text-left transition-all duration-200 hover:border-orange-500/50 hover:bg-orange-500/5"
			>
				<span class="sr-only">{strings.support.openBoostyAria}</span>
				<div class="flex items-center gap-3">
					<div
						class="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600"
					>
						<BoostyIcon size={18} class="text-orange-600" />
					</div>
					<div>
						{#if support.boostyTitle.trim()}
							<p
								class="text-sm font-semibold text-foreground transition-colors group-hover:text-orange-600"
							>
								{support.boostyTitle}
							</p>
						{/if}
						{#if support.boostyDescription.trim()}
							<p class="line-clamp-1 text-xs text-muted-foreground">
								{support.boostyDescription}
							</p>
						{/if}
					</div>
				</div>
				<ExternalLink class="h-4 w-4 shrink-0 text-muted-foreground" />
			</button>
		{/if}

		<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
			{#if support.telegramWalletEnabled && support.telegramWalletAddress}
				<button
					type="button"
					onclick={openTelegramWallet}
					class="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 text-left transition hover:border-sky-500/40 hover:bg-sky-500/5"
				>
					<div
						class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-500"
					>
						<TelegramIcon size={18} />
					</div>
					<div class="min-w-0">
						<p class="truncate text-xs font-semibold text-foreground">Telegram</p>
						<p class="truncate text-[11px] text-muted-foreground">{strings.support.openQrLabel}</p>
					</div>
				</button>
			{/if}

			{#each support.cards as card, cardIndex (`compact-card-${card.number}-${cardIndex}`)}
				{#if card.enabled && (card.number || card.payUrl)}
					<button
						type="button"
						onclick={() => openBankCard(card)}
						class="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 text-left transition hover:border-primary/40 hover:bg-muted/40"
					>
						<div
							class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
							style={`background: linear-gradient(135deg, ${card.colorFrom || '#0f172a'}, ${card.colorMid || card.colorTo || '#1e3a8a'} 55%, ${card.colorTo || '#312e81'})`}
						>
							<CreditCard class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<p class="truncate text-xs font-semibold text-foreground">
								{card.label}
							</p>
							<p class="truncate font-mono text-[11px] text-muted-foreground">
								{card.number || strings.support.openQrLabel}
							</p>
						</div>
					</button>
				{/if}
			{/each}

			{#each support.wallets as wallet, walletIndex (`compact-wallet-${wallet.network}-${walletIndex}`)}
				{#if wallet.enabled && wallet.address}
					<button
						type="button"
						onclick={() => openWallet(wallet)}
						class="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 text-left transition hover:border-sky-500/40 hover:bg-muted/40"
					>
						<div
							class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-500"
						>
							<Wallet class="h-4 w-4" />
						</div>
						<div class="min-w-0">
							<p class="truncate text-xs font-semibold text-foreground">
								{CRYPTO_NETWORK_LABELS[wallet.network]}
							</p>
							<p class="truncate text-[11px] text-muted-foreground">
								{strings.support.openQrLabel}
							</p>
						</div>
					</button>
				{/if}
			{/each}
		</div>
	</div>
{:else}
	<div class="@container space-y-10">
		<!-- TON Connect wallet login -->
		{#if showTonConnect && hasSupportWallet}
			<TonWalletConnect manifestUrl={tonConnectManifestUrl} />
		{/if}

		<!-- Boosty, Telegram and crypto -->
		<div class="grid grid-cols-1 gap-8 @lg:grid-cols-2 @3xl:grid-cols-3">
			{#if support.boostyEnabled && support.boostyUrl}
				<section class="min-w-0">
					<div class="mb-3 flex items-center gap-2">
						<BoostyIcon class="h-5 w-5 text-orange-500" size={20} />
						{#if support.boostyTitle.trim()}
							<h2 class="truncate text-base font-semibold">{support.boostyTitle}</h2>
						{/if}
					</div>
					<button
						type="button"
						onclick={() => (boostyOpen = true)}
						class="group block w-full text-left transition hover:brightness-105"
					>
						<span class="sr-only">{strings.support.openBoostyAria}</span>
						<BoostySupportCard
							title={support.boostyTitle}
							description={support.boostyDescription}
							caption={support.boostyCardLabel}
						/>
					</button>
				</section>
			{/if}

			{#if support.telegramWalletEnabled && support.telegramWalletAddress}
				<section class="min-w-0">
					<div class="mb-3 flex items-center gap-2">
						<TelegramIcon class="h-5 w-5 text-sky-500" size={20} />
						<h2 class="text-base font-semibold">Telegram</h2>
					</div>
					<button
						type="button"
						onclick={openTelegramWallet}
						class="group block w-full text-left transition hover:brightness-105"
					>
						<span class="sr-only">{strings.broadcasts.openTelegramWalletSr}</span>
						<TelegramWalletCard />
					</button>
				</section>
			{/if}

			{#if support.wallets.filter((wallet) => wallet.enabled && wallet.address).length > 0}
				<section class="min-w-0">
					<div class="mb-3 flex items-center gap-2">
						<Wallet class="h-5 w-5 text-sky-500" />
						<h2 class="text-base font-semibold">{strings.support.cryptoTitle}</h2>
					</div>
					<div class="space-y-4">
						{#each support.wallets as wallet, walletIndex (`${wallet.network}-${wallet.address}-${walletIndex}`)}
							{#if wallet.enabled && wallet.address}
								<button
									type="button"
									onclick={() => openWallet(wallet)}
									class="block w-full text-left transition hover:brightness-105"
								>
									<span class="sr-only">{strings.broadcasts.openWalletQrSr}</span>
									<CryptoWalletCard {wallet} />
								</button>
							{/if}
						{/each}
					</div>
				</section>
			{/if}
		</div>

		<!-- Bank cards -->
		{#if support.cards.filter((card) => card.enabled && (card.number || card.payUrl)).length > 0}
			<div class="space-y-3">
				<div class="flex items-center gap-2">
					<CreditCard class="h-5 w-5 text-primary" />
					<h2 class="text-base font-semibold">{strings.support.cardTransferTitle}</h2>
				</div>
				<div class="flex flex-wrap gap-4">
					{#each support.cards as card, cardIndex (`${card.number}-${card.label}-${card.payUrl}-${cardIndex}`)}
						{#if card.enabled && (card.number || card.payUrl)}
							<div class="w-full sm:w-80">
								<div
									class="relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl p-5 text-white shadow-lg"
									style={`background: linear-gradient(135deg, ${card.colorFrom || '#0f172a'}, ${card.colorMid || card.colorTo || '#1e3a8a'} 55%, ${card.colorTo || '#312e81'})`}
								>
									<button
										type="button"
										class="absolute inset-0 z-0 cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
										onclick={() => openBankCard(card)}
										aria-label={strings.support.openQrCardAria(
											card.label || strings.support.bankCardFallback
										)}
									></button>
									<div
										class="pointer-events-none relative z-10 flex items-start justify-between gap-3"
									>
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
												onclick={() => copyCardNumber(card.number)}
											>
												<span class="sr-only">{strings.support.copyCardLabel}</span>
												{#if copiedCard === card.number}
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
						{/if}
					{/each}
				</div>
			</div>
		{/if}
	</div>
{/if}

<SupportCardModal bind:open={paymentOpen} {...payment} />
<BoostySupportModal
	bind:open={boostyOpen}
	title={support.boostyTitle}
	description={support.boostyDescription}
	boostyUrl={support.boostyUrl}
/>
