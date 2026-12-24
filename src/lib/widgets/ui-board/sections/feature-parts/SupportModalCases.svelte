<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import {
		BoostySupportBody,
		SupportCardCoins,
		SupportCardFlip,
		SupportCardMarquee,
		SupportSheetModal,
		TonWalletConnected,
		TonWalletDisconnected,
		TonWalletShell,
		boostySupportView,
		buildSupportCardQrDataUrl,
		compactCardValue,
		groupCardValue,
		supportCardWalletAction
	} from '$lib/features/support/ui/modal-parts';
	import { strings } from '$lib/shared/constants';

	const noop = () => {};
	const demoAddress = 'UQDEMO000000000000000000000000000000000000000000';
	const compactAddress = compactCardValue(demoAddress);
	const groups = groupCardValue(compactAddress);
	const spacedAddress = groups.join(' ');
	const demoQr = buildSupportCardQrDataUrl(demoAddress);
	const demoWalletAction = supportCardWalletAction({
		tonTarget: true,
		connected: true,
		compactValue: compactAddress,
		brand: 'telegram'
	});
	const boosty = boostySupportView({
		title: 'Boosty',
		description: 'Подписка и донаты на развитие проекта',
		boostyUrl: 'https://boosty.to/hedgehoginc'
	});

	let boostyOpen = $state(true);
</script>

<Specimen
	file="src/lib/features/support/ui/modal-parts/SupportCardFlip.svelte"
	provenance="real"
	note="w29 support-modals: лицевая QR-сторона и оборот с адресом; demo-props: фиктивный адрес/QR и walletAction, колбэки noop"
>
	<div class="ub-state-grid">
		<StateCell state="front · QR" provenance="real">
			<div class="relative h-[315px] w-[280px]">
				<SupportCardFlip
					rotation={0}
					qr={demoQr}
					centerLogo="gram"
					copyValue={demoAddress}
					copyLabel={strings.broadcasts.qrCopyAddressLabel}
					{groups}
					walletAction={demoWalletAction}
					onCopy={noop}
					onShowQr={noop}
					onOpenWallet={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="back · адрес" provenance="real">
			<div class="relative h-[315px] w-[280px]">
				<SupportCardFlip
					rotation={180}
					qr={demoQr}
					centerLogo="gram"
					copyValue={demoAddress}
					{groups}
					walletAction={demoWalletAction}
					onCopy={noop}
					onShowQr={noop}
					onOpenWallet={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/modal-parts/SupportCardCoins.svelte"
	provenance="real"
	note="w29 support-modals: чипы сетей/монет на карточке; demo-props: набор валют тона и эфира"
>
	<div class="ub-state-grid">
		<StateCell state="light · GRAM / USDT / ETH" provenance="real">
			<div class="rounded-2xl bg-white p-3">
				<SupportCardCoins coins={['ton', 'usdt', 'eth']} light={true} />
			</div>
		</StateCell>
		<StateCell state="dark · GRAM / USDT" provenance="real">
			<div class="rounded-2xl bg-[#0b84ff] p-3">
				<SupportCardCoins coins={['ton', 'usdt']} light={false} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/modal-parts/SupportCardMarquee.svelte"
	provenance="real"
	note="w29 support-modals: canvas-строка адреса по контуру карточки; demo-props: тот же фиктивный адрес, светлая/тёмная палитра"
>
	<div class="ub-state-grid">
		<StateCell state="dark" provenance="real">
			<div
				class="relative h-[355px] w-[320px] overflow-hidden rounded-[32px]"
				style="background: linear-gradient(145deg, #0b84ff, #087cf5)"
			>
				<SupportCardMarquee text={spacedAddress} />
			</div>
		</StateCell>
		<StateCell state="light" provenance="real">
			<div class="relative h-[355px] w-[320px] overflow-hidden rounded-[32px] bg-white">
				<SupportCardMarquee text={spacedAddress} light />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/modal-parts/TonWalletConnected.svelte"
	provenance="real"
	note="w29 support-modals: подключённый кошелёк в оболочке TonWalletShell; demo-props: адрес и подписи сети, кнопки noop (реальный кошелёк не трогаем)"
>
	<div class="ub-state-grid">
		<StateCell state="verified" provenance="real">
			<div class="w-[540px] max-w-full">
				<TonWalletShell>
					<TonWalletConnected
						address={demoAddress}
						appLabel="Telegram"
						networkLabel="TON Mainnet"
						verified={true}
						onVerify={noop}
						onCopy={noop}
						onDisconnect={noop}
					/>
				</TonWalletShell>
			</div>
		</StateCell>
		<StateCell state="unverified · verifying" provenance="real">
			<div class="w-[540px] max-w-full">
				<TonWalletShell>
					<TonWalletConnected
						address={demoAddress}
						appLabel="Walt"
						networkLabel="TON Testnet"
						verified={false}
						verifying={true}
						onVerify={noop}
						onCopy={noop}
						onDisconnect={noop}
					/>
				</TonWalletShell>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/modal-parts/TonWalletDisconnected.svelte"
	provenance="real"
	note="w29 support-modals: состояния до подключения (loading/ready/opening/error); demo-props: status и canConnect, ошибка — строка из strings"
>
	<div class="ub-state-grid">
		<StateCell state="loading" provenance="real">
			<div class="w-[540px] max-w-full">
				<TonWalletShell>
					<TonWalletDisconnected status="loading" canConnect={false} onConnect={noop} />
				</TonWalletShell>
			</div>
		</StateCell>
		<StateCell state="ready" provenance="real">
			<div class="w-[540px] max-w-full">
				<TonWalletShell>
					<TonWalletDisconnected status="ready" canConnect={true} onConnect={noop} />
				</TonWalletShell>
			</div>
		</StateCell>
		<StateCell state="opening" provenance="real">
			<div class="w-[540px] max-w-full">
				<TonWalletShell>
					<TonWalletDisconnected status="opening" canConnect={true} onConnect={noop} />
				</TonWalletShell>
			</div>
		</StateCell>
		<StateCell state="error" provenance="real">
			<div class="w-[540px] max-w-full">
				<TonWalletShell error={strings.support.tonConnectFailed}>
					<TonWalletDisconnected status="error" canConnect={true} onConnect={noop} />
				</TonWalletShell>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/modal-parts/BoostySupportBody.svelte"
	provenance="real"
	note="w29 support-modals: тело Boosty-модалки в общем SupportSheetModal (inline modal=false, portalProps.disabled); demo-props: заголовок/описание/URL из boostySupportView"
>
	<StateCell state="open · inline" provenance="real">
		<div class="ub-inline-modal support-modal-inline-frame">
			<SupportSheetModal
				bind:open={boostyOpen}
				background="var(--gradient-support-boosty-modal)"
				modal={false}
				portalProps={{ disabled: true }}
			>
				<BoostySupportBody
					displayTitle={boosty.displayTitle}
					description={boosty.description}
					subscribeUrl={boosty.subscribeUrl}
					donateUrl={boosty.donateUrl}
				/>
			</SupportSheetModal>
		</div>
	</StateCell>
</Specimen>

<style>
	.support-modal-inline-frame {
		background: linear-gradient(160deg, var(--muted), var(--background));
	}
</style>
