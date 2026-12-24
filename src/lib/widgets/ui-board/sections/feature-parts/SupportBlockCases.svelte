<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import SupportBlock from '$lib/features/support/ui/SupportBlock.svelte';
	import {
		SupportBankCard,
		SupportBankCardsSection,
		SupportBoostySection,
		SupportCompactBlock,
		SupportCryptoSection
	} from '$lib/features/support/ui/block-parts';
	import type { SiteBankCard, SiteCryptoWallet, SiteSupportSettings } from '$lib/shared/types';

	const TON_WALLET: SiteCryptoWallet = {
		enabled: true,
		network: 'ton',
		coins: ['ton', 'usdt', 'xaut'],
		address: 'UQDemoTonWallet0000000000000000000000000000',
		qrUrl: '',
		colorFrom: '',
		colorMid: '',
		colorTo: ''
	};

	const ETHEREUM_WALLET: SiteCryptoWallet = {
		enabled: true,
		network: 'ethereum',
		coins: ['eth', 'usdt'],
		address: '0x000000000000000000000000000000000000dEaD',
		qrUrl: '',
		colorFrom: '',
		colorMid: '',
		colorTo: ''
	};

	const NUMBER_CARD: SiteBankCard = {
		enabled: true,
		brand: 'HEDGEHOG.INC',
		label: 'Сбербанк',
		number: '4817 7603 3434 7832',
		payUrl: 'https://example.test/pay/sber',
		qrUrl: '',
		colorFrom: '#0f172a',
		colorMid: '#1e3a8a',
		colorTo: '#312e81'
	};

	const PAYURL_CARD: SiteBankCard = {
		enabled: true,
		brand: 'HEDGEHOG.INC',
		label: 'Т-Банк',
		number: '',
		payUrl: 'https://example.test/pay/tbank',
		qrUrl: '',
		colorFrom: '#111111',
		colorMid: '',
		colorTo: '#333333'
	};

	const DEMO_SUPPORT: SiteSupportSettings = {
		boostyEnabled: true,
		boostyUrl: 'https://boosty.to/hedgehoginc',
		boostyTitle: 'Boosty',
		boostyDescription: 'Закрытый чат и бонусы подписчиков',
		boostyCardLabel: 'Поддержка Boosty',
		broadcastBoostyEnabled: true,
		cards: [NUMBER_CARD, PAYURL_CARD],
		broadcastCardsEnabled: true,
		wallets: [TON_WALLET, ETHEREUM_WALLET],
		telegramWalletEnabled: true,
		telegramWalletAddress: 'UQDemoTelegramWallet00000000000000000000'
	};

	const EMPTY_SUPPORT: SiteSupportSettings = {
		...DEMO_SUPPORT,
		boostyEnabled: false,
		telegramWalletEnabled: false,
		telegramWalletAddress: '',
		cards: [],
		wallets: []
	};
</script>

<Specimen
	file="src/lib/features/support/ui/SupportBlock.svelte"
	provenance="real"
	note="w29 support-block: полный /support-блок — Boosty, Telegram, 2 криптокошелька и 2 банковские карты; demo-props — mock (адреса, номера, цвета), TON Connect выключен, модалки закрыты"
>
	<div class="ub-state-grid">
		<StateCell state="full · boosty + telegram + 2 кошелька + 2 карты" provenance="real">
			<div class="w-[980px] max-w-full">
				<SupportBlock support={DEMO_SUPPORT} />
			</div>
		</StateCell>
		<StateCell state="empty · все методы выключены" provenance="real">
			<div class="w-[980px] max-w-full">
				<SupportBlock support={EMPTY_SUPPORT} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/block-parts/SupportCompactBlock.svelte"
	provenance="real"
	note="w29 support-block: компактная ветка панели донатов трансляции — Boosty, Telegram, карты и кошельки, затем пустое состояние; demo-props — mock, обработчики no-op"
>
	<div class="ub-state-grid">
		<StateCell state="compact · boosty + telegram + 2 карты + 2 кошелька" provenance="real">
			<div class="w-[420px] max-w-full">
				<SupportCompactBlock
					support={DEMO_SUPPORT}
					onBoosty={() => {}}
					onTelegram={() => {}}
					onWallet={() => {}}
					onCard={() => {}}
				/>
			</div>
		</StateCell>
		<StateCell state="compact · все методы выключены" provenance="real">
			<div class="w-[420px] max-w-full">
				<SupportCompactBlock
					support={EMPTY_SUPPORT}
					onBoosty={() => {}}
					onTelegram={() => {}}
					onWallet={() => {}}
					onCard={() => {}}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/block-parts/SupportBoostySection.svelte"
	provenance="real"
	note="w29 support-block: секция Boosty — заголовок с иконкой и карточка-ссылка; demo-props — mock (title, description, caption), onOpen no-op"
>
	<div class="ub-state-grid">
		<StateCell state="boosty · title, description, caption" provenance="real">
			<div class="w-[360px] max-w-full">
				<SupportBoostySection
					title="Boosty"
					description="Закрытый чат и бонусы подписчиков"
					caption="Поддержка Boosty"
					onOpen={() => {}}
				/>
			</div>
		</StateCell>
		<StateCell state="boosty · пустой title и caption" provenance="real">
			<div class="w-[360px] max-w-full">
				<SupportBoostySection title="  " description="" caption="" onOpen={() => {}} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/block-parts/SupportCryptoSection.svelte"
	provenance="real"
	note="w29 support-block: секция криптокошельков — TON и Ethereum через CryptoWalletCard, плюс скрытие при пустом списке; demo-props — mock (адреса/монеты), onOpen no-op"
>
	<div class="ub-state-grid">
		<StateCell state="wallets · TON + Ethereum" provenance="real">
			<div class="w-[480px] max-w-full">
				<SupportCryptoSection wallets={[TON_WALLET, ETHEREUM_WALLET]} onOpen={() => {}} />
			</div>
		</StateCell>
		<StateCell state="wallets · пусто → секция скрыта" provenance="real">
			<div class="w-[480px] max-w-full">
				<SupportCryptoSection wallets={[]} onOpen={() => {}} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/block-parts/SupportBankCardsSection.svelte"
	provenance="real"
	note="w29 support-block: перевод по карте — сетка SupportBankCard с номером и картой только с payUrl; demo-props — mock (номера/цвета), onOpen no-op, копирование не выполняется"
>
	<div class="ub-state-grid">
		<StateCell state="cards · номер + payUrl-only" provenance="real">
			<div class="w-[860px] max-w-full">
				<SupportBankCardsSection cards={[NUMBER_CARD, PAYURL_CARD]} onOpen={() => {}} />
			</div>
		</StateCell>
		<StateCell state="cards · пусто → секция скрыта" provenance="real">
			<div class="w-[860px] max-w-full">
				<SupportBankCardsSection cards={[]} onOpen={() => {}} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/block-parts/SupportBankCard.svelte"
	provenance="real"
	note="w29 support-block: карта перевода — обычное состояние, «Скопировано» после клика и карта без номера (—); demo-props — mock, onOpen/onCopy no-op"
>
	<div class="ub-state-grid">
		<StateCell state="default · номер карты" provenance="real">
			<SupportBankCard card={NUMBER_CARD} onOpen={() => {}} onCopy={() => {}} />
		</StateCell>
		<StateCell state="copied · «Скопировано»" provenance="real">
			<SupportBankCard card={NUMBER_CARD} copied onOpen={() => {}} onCopy={() => {}} />
		</StateCell>
		<StateCell state="payUrl-only · номер отсутствует" provenance="real">
			<SupportBankCard card={PAYURL_CARD} onOpen={() => {}} onCopy={() => {}} />
		</StateCell>
	</div>
</Specimen>
