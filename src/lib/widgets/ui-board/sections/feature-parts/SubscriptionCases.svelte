<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import {
		DonorsPodium,
		DonorsRankedList,
		SubscriptionDonationsCard,
		SubscriptionPerksCard,
		SubscriptionStatusCard,
		type SubscriptionAccountView,
		type SubscriptionDonationsView,
		type SubscriptionEventView,
		type SubscriptionSummaryView
	} from '$lib/features/subscription/ui/parts';
	import type { PublicDonorEntry } from '$lib/entities/donor';

	const PRICE = 7;

	const ACTIVE_DONATIONS: SubscriptionDonationsView = {
		totalRub: 2100,
		donationsCount: 9,
		lastDonationAt: new Date('2026-12-12T16:30:00Z')
	};
	const INACTIVE_DONATIONS: SubscriptionDonationsView = {
		totalRub: 900,
		donationsCount: 4,
		lastDonationAt: new Date('2026-11-28T16:05:00Z')
	};

	const activeSummary: SubscriptionSummaryView = {
		active: true,
		isLifetime: false,
		blocked: false,
		blockedReason: null,
		revoked: false,
		revokedDaysLeft: null,
		expiresAt: new Date('2027-01-15T18:00:00Z'),
		expiredAt: null,
		daysLeft: 22,
		boostyActive: true,
		telegramActive: true,
		discordActive: true,
		telegramCheckedAt: new Date('2026-12-24T06:20:00Z'),
		discordCheckedAt: new Date('2026-12-22T06:20:00Z')
	};
	const blockedSummary: SubscriptionSummaryView = {
		...activeSummary,
		active: false,
		blocked: true,
		blockedReason: 'Доступ приостановлен: не подтверждена подписка Boosty.',
		telegramActive: false,
		discordActive: false,
		boostyActive: false,
		expiresAt: null,
		daysLeft: null
	};
	const shortfallSummary: SubscriptionSummaryView = {
		...activeSummary,
		active: false,
		telegramActive: false,
		discordActive: false,
		boostyActive: false,
		expiresAt: null,
		daysLeft: null,
		expiredAt: new Date('2026-12-20T17:00:00Z')
	};

	const activeTelegram: SubscriptionAccountView = { accountId: 'demo-tg-1001', username: 'reader' };
	const activeDiscord: SubscriptionAccountView = { accountId: 'demo-dc-2002', username: 'reader' };

	const donationEvents: SubscriptionEventView[] = [
		{
			id: 'demo-donation-1',
			type: 'donation',
			source: 'ton',
			days: null,
			amountRub: 500,
			pricePerDay: null,
			afterLifetime: null,
			note: 'На новую главу',
			createdAt: new Date('2026-12-22T10:00:00Z')
		},
		{
			id: 'demo-donation-2',
			type: 'donation',
			source: 'sber',
			days: null,
			amountRub: 350,
			pricePerDay: null,
			afterLifetime: null,
			note: null,
			createdAt: new Date('2026-12-18T13:40:00Z')
		}
	];

	const topDonors: PublicDonorEntry[] = [
		{
			rank: 1,
			entryId: 'demo-donor-1',
			userId: 'demo-user-1',
			displayName: 'Анна Читательница',
			avatar: null,
			isAnonymous: false,
			isLifetime: true,
			amountRub: 24000,
			donationsCount: 14,
			lastDonationAt: '2026-12-15T12:00:00.000Z'
		},
		{
			rank: 2,
			entryId: 'demo-donor-2',
			userId: 'demo-user-2',
			displayName: 'Михаил',
			avatar: null,
			isAnonymous: false,
			isLifetime: false,
			amountRub: null,
			donationsCount: 8,
			lastDonationAt: '2026-12-10T12:00:00.000Z'
		},
		{
			rank: 3,
			entryId: 'demo-donor-3',
			userId: 'demo-user-3',
			displayName: 'Екатерина',
			avatar: null,
			isAnonymous: false,
			isLifetime: false,
			amountRub: 8500,
			donationsCount: 5,
			lastDonationAt: '2026-12-05T12:00:00.000Z'
		}
	];

	const restDonors: PublicDonorEntry[] = [
		{
			rank: 4,
			entryId: 'demo-donor-4',
			userId: null,
			displayName: 'Анонимный слушатель',
			avatar: null,
			isAnonymous: true,
			isLifetime: false,
			amountRub: null,
			donationsCount: 3,
			lastDonationAt: null
		},
		{
			rank: 5,
			entryId: 'demo-donor-5',
			userId: 'demo-user-5',
			displayName: 'Мария',
			avatar: null,
			isAnonymous: false,
			isLifetime: true,
			amountRub: 4200,
			donationsCount: 6,
			lastDonationAt: '2026-11-20T12:00:00.000Z'
		},
		{
			rank: 6,
			entryId: 'demo-donor-6',
			userId: 'demo-user-6',
			displayName: 'Дмитрий',
			avatar: null,
			isAnonymous: false,
			isLifetime: false,
			amountRub: 2900,
			donationsCount: 2,
			lastDonationAt: '2026-11-01T12:00:00.000Z'
		}
	];

	const premiumDonorIds = new Set(['demo-user-1', 'demo-user-3', 'demo-user-5']);
</script>

<Specimen
	file="src/lib/features/subscription/ui/parts/SubscriptionStatusCard.svelte"
	provenance="real"
	note="w19 account-subscription: статус, баланс, донаты, бейджи источников, блокировка и нехватка до дня; props — mock (демо-summary/даты/суммы), price 7 ₽"
>
	<div class="ub-state-grid">
		<StateCell state="active · 22 дня · баланс 344 ₽" provenance="real">
			<div class="w-[760px] max-w-full">
				<SubscriptionStatusCard
					summary={activeSummary}
					lastExpiresAt={null}
					balanceRub={344}
					price={PRICE}
					donations={ACTIVE_DONATIONS}
					boostyBlogUrl="https://boosty.to/demo"
				/>
			</div>
		</StateCell>
		<StateCell state="blocked · причина блокировки" provenance="real">
			<div class="w-[760px] max-w-full">
				<SubscriptionStatusCard
					summary={blockedSummary}
					lastExpiresAt={null}
					balanceRub={344}
					price={PRICE}
					donations={ACTIVE_DONATIONS}
					boostyBlogUrl="https://boosty.to/demo"
				/>
			</div>
		</StateCell>
		<StateCell state="inactive · не хватает 3 ₽ до дня" provenance="real">
			<div class="w-[760px] max-w-full">
				<SubscriptionStatusCard
					summary={shortfallSummary}
					lastExpiresAt={new Date('2026-12-20T17:00:00Z')}
					balanceRub={4}
					price={PRICE}
					donations={INACTIVE_DONATIONS}
					boostyBlogUrl="https://boosty.to/demo"
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/subscription/ui/parts/SubscriptionPerksCard.svelte"
	provenance="real"
	note="w19 account-subscription: «Что даёт подписка» + SubscriptionPerkGrid с бейджами подключения; props — mock (summary active, Telegram и Discord подключены)"
>
	<div class="ub-state-grid">
		<StateCell state="active · Telegram и Discord подключены" provenance="real">
			<div class="w-[760px] max-w-full">
				<SubscriptionPerksCard
					summary={activeSummary}
					telegram={activeTelegram}
					discord={activeDiscord}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/subscription/ui/parts/SubscriptionDonationsCard.svelte"
	provenance="real"
	note="w19 account-subscription: карточка донатов с SubscriptionEventRow (TON-иконка, суффикс, примечание, дата); props — mock (2 доната, totalRub 850 ₽, onOpenAll no-op)"
>
	<div class="ub-state-grid">
		<StateCell state="donations · 2 recent · 850 ₽" provenance="real">
			<div class="w-[560px] max-w-full">
				<SubscriptionDonationsCard events={donationEvents} totalRub={850} />
			</div>
		</StateCell>
		<StateCell state="empty · донатов нет" provenance="real">
			<div class="w-[560px] max-w-full">
				<SubscriptionDonationsCard events={[]} totalRub={0} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/subscription/ui/parts/DonorsPodium.svelte"
	provenance="real"
	note="w19 account-subscription: подиум топ-3 из DonorsPage (места, корона/медаль, скрытая сумма, lifetime, premium-аватар); props — mock (3 донора, premiumUserIds demo-set)"
>
	<div class="ub-state-grid">
		<StateCell state="podium · 3 донора · place 1/2/3" provenance="real">
			<div class="w-[760px] max-w-full">
				<DonorsPodium donors={topDonors} premiumUserIds={premiumDonorIds} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/subscription/ui/parts/DonorsRankedList.svelte"
	provenance="real"
	note="w19 account-subscription: остальные места DonorsPage (rank, avatar, lifetime-корона, скрытая сумма); props — mock (1 анонимный, 2 именных донора, premiumUserIds demo-set)"
>
	<div class="ub-state-grid">
		<StateCell state="ranked · 3 позиции (4–6)" provenance="real">
			<div class="w-[640px] max-w-full">
				<DonorsRankedList donors={restDonors} premiumUserIds={premiumDonorIds} />
			</div>
		</StateCell>
	</div>
</Specimen>
