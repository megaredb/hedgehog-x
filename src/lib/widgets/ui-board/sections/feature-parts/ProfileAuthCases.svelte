<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import { strings } from '$lib/shared/constants';
	import type { SessionUser } from '$lib/features/auth/providers';
	import type { LinkedAccount } from '$lib/shared/types';
	import AuthProviderList from '$lib/features/auth/ui/parts/AuthProviderList.svelte';
	import ProfileAccountCard from '$lib/features/profile/ui/parts/ProfileAccountCard.svelte';
	import ProfileAuthMethodsSection from '$lib/features/profile/ui/parts/ProfileAuthMethodsSection.svelte';
	import ProfileDonorPrivacySection from '$lib/features/profile/ui/parts/ProfileDonorPrivacySection.svelte';
	import MomentProposalCard from '$lib/features/profile/ui/parts/MomentProposalCard.svelte';
	import type { MomentProposalCardData } from '$lib/features/profile/ui/parts/profile-moments-view';

	const demoUser: NonNullable<SessionUser> & { id: string; name: string; email: string } = {
		id: 'ub-demo-user-w19',
		name: 'Анна Соколова',
		email: 'anna@example.test',
		image: null,
		telegramAvatar: null,
		telegramOidcUsername: 'anna_sokolova',
		discordAvatar: null,
		discordUsername: 'anna.sokolova'
	};

	const linkedAccounts: LinkedAccount[] = [
		{
			id: 'ub-demo-account-1',
			providerId: 'telegram-oidc',
			accountId: 'tg-44812017',
			userId: 'ub-demo-user-w19',
			createdAt: new Date('2026-01-12T10:00:00.000Z'),
			updatedAt: new Date('2026-01-12T10:00:00.000Z')
		},
		{
			id: 'ub-demo-account-2',
			providerId: 'discord',
			accountId: 'dc-99302541',
			userId: 'ub-demo-user-w19',
			createdAt: new Date('2026-02-03T18:05:00.000Z'),
			updatedAt: new Date('2026-02-03T18:05:00.000Z')
		}
	];

	const singleTelegramAccount = linkedAccounts.slice(0, 1);

	const approvedProposal: MomentProposalCardData = {
		id: 'ub-demo-proposal-approved',
		title: 'Встреча у старого маяка',
		note: 'Здесь начинается сцена с фонарём — таймкод сразу после шума прибоя.',
		timestampSeconds: 734,
		status: 'approved',
		action: 'create',
		reviewComment: 'Хороший момент, добавили в главу.',
		createdAt: '2026-03-14T09:30:00.000Z',
		reviewedAt: '2026-03-15T12:10:00.000Z',
		chapterNumber: 12,
		chapterTitle: 'Старый маяк',
		bookTitle: 'Северный тракт',
		volumeTitle: 'Эхо северных лесов',
		illustration: {
			id: 'ub-demo-illustration',
			imageUrl: '/logo.webp',
			blurhash: null,
			caption: 'Маяк на скалистом берегу'
		},
		href: '/profile/moments'
	};

	const pendingProposal: MomentProposalCardData = {
		id: 'ub-demo-proposal-pending',
		title: 'Шёпот за дверью',
		note: null,
		timestampSeconds: 1912,
		status: 'pending',
		action: 'update',
		reviewComment: null,
		createdAt: '2026-03-18T17:42:00.000Z',
		reviewedAt: null,
		chapterNumber: 4,
		chapterTitle: 'Огни на том берегу',
		bookTitle: 'Северный тракт',
		volumeTitle: 'Эхо северных лесов',
		illustration: null,
		href: null
	};

	const rejectedProposal: MomentProposalCardData = {
		...approvedProposal,
		id: 'ub-demo-proposal-rejected',
		title: 'Пауза после грозы',
		timestampSeconds: 603,
		status: 'rejected',
		reviewComment: 'Таймкод уже занят другим моментом.',
		reviewedAt: '2026-03-16T08:15:00.000Z',
		illustration: null,
		href: null
	};

	function ignoreProvider() {}
	function ignorePrivacy() {}
</script>

<Specimen
	file="src/lib/features/auth/ui/parts/AuthProviderList.svelte"
	provenance="real"
	note="w19 account/profile/auth: OAuth-кнопки Telegram/Discord с brand-цветами; demo props: submitting=null и 'telegram-oidc', onSelect — no-op"
>
	<div class="ub-state-grid">
		<StateCell state="default · Telegram + Discord" provenance="real">
			<AuthProviderList onSelect={ignoreProvider} />
		</StateCell>
		<StateCell state="connecting · Telegram" provenance="real">
			<AuthProviderList submitting="telegram-oidc" onSelect={ignoreProvider} />
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/profile/ui/parts/ProfileAccountCard.svelte"
	provenance="real"
	note="w19 account/profile/auth: карточка профиля (аватар, имя, ID, дата регистрации, последний вход); demo props: пользователь «Анна Соколова», lastProviderLabel='Telegram', registeredAt 14.03.2026, premium=true, editDisabled=false, onEdit — no-op"
>
	<div class="ub-state-grid">
		<StateCell state="filled · Telegram, дата известна" provenance="real">
			<ProfileAccountCard
				user={demoUser}
				registeredAt="2026-03-14T09:30:00.000Z"
				premium={true}
				lastProviderLabel="Telegram"
				editDisabled={false}
				onEdit={() => {}}
			/>
		</StateCell>
		<StateCell state="empty · без провайдера и даты" provenance="real">
			<ProfileAccountCard
				user={demoUser}
				registeredAt={null}
				premium={false}
				lastProviderLabel={null}
				editDisabled={false}
				onEdit={() => {}}
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/profile/ui/parts/ProfileAuthMethodsSection.svelte"
	provenance="real"
	note="w19 account/profile/auth: реальная секция способов входа → ProfileProviderRow; demo props: demoUser с username'ами, accounts — 2 linked / 1 linked / 0, error из strings.profile.loadErrorFallback, onLink/onUnlink — no-op"
>
	<div class="ub-state-grid">
		<StateCell state="linked · оба способа" provenance="real">
			<ProfileAuthMethodsSection
				user={demoUser}
				accounts={linkedAccounts}
				error={null}
				isLoading={false}
				pending={false}
				online={true}
				onLink={ignoreProvider}
				onUnlink={ignoreProvider}
			/>
		</StateCell>
		<StateCell state="linked · последний способ (unlink disabled)" provenance="real">
			<ProfileAuthMethodsSection
				user={demoUser}
				accounts={singleTelegramAccount}
				error={null}
				isLoading={false}
				pending={false}
				online={true}
				onLink={ignoreProvider}
				onUnlink={ignoreProvider}
			/>
		</StateCell>
		<StateCell state="loading · загрузка способов входа" provenance="real">
			<ProfileAuthMethodsSection
				user={demoUser}
				accounts={[]}
				error={null}
				isLoading={true}
				pending={false}
				online={true}
				onLink={ignoreProvider}
				onUnlink={ignoreProvider}
			/>
		</StateCell>
		<StateCell state="error · ошибка загрузки" provenance="real">
			<ProfileAuthMethodsSection
				user={demoUser}
				accounts={[]}
				error={strings.profile.loadErrorFallback}
				isLoading={false}
				pending={false}
				online={true}
				onLink={ignoreProvider}
				onUnlink={ignoreProvider}
			/>
		</StateCell>
		<StateCell state="offline · привязка disabled" provenance="real">
			<ProfileAuthMethodsSection
				user={demoUser}
				accounts={linkedAccounts}
				error={null}
				isLoading={false}
				pending={false}
				online={false}
				onLink={ignoreProvider}
				onUnlink={ignoreProvider}
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/profile/ui/parts/ProfileDonorPrivacySection.svelte"
	provenance="real"
	note="w19 account/profile/auth: реальная секция приватности донатера с двумя Switch и статусом; demo props: showInDonorsList/showDonationAmount, saving=false, online=true, status из strings.profile, onChange — no-op"
>
	<div class="ub-state-grid">
		<StateCell state="on · сумма видна, status success" provenance="real">
			<ProfileDonorPrivacySection
				showInDonorsList={true}
				showDonationAmount={true}
				saving={false}
				online={true}
				status={{ kind: 'success', text: strings.profile.privacySaved }}
				onChange={ignorePrivacy}
			/>
		</StateCell>
		<StateCell state="off · сумма disabled, status error" provenance="real">
			<ProfileDonorPrivacySection
				showInDonorsList={false}
				showDonationAmount={false}
				saving={false}
				online={true}
				status={{ kind: 'error', text: strings.profile.privacySaveError }}
				onChange={ignorePrivacy}
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/profile/ui/parts/MomentProposalCard.svelte"
	provenance="real"
	note="w19 account/profile/auth: карточка предложенного таймкода с BlurhashImage, Badge статуса/действия, комментарием модератора; demo props: MomentProposalCardData c approved/pending/rejected, illustration — /logo.webp и null, href — /profile/moments и null"
>
	<div class="ub-state-grid">
		<StateCell state="approved · с иллюстрацией" provenance="real">
			<MomentProposalCard proposal={approvedProposal} />
		</StateCell>
		<StateCell state="pending · без иллюстрации" provenance="real">
			<MomentProposalCard proposal={pendingProposal} />
		</StateCell>
		<StateCell state="rejected · с комментарием" provenance="real">
			<MomentProposalCard proposal={rejectedProposal} />
		</StateCell>
	</div>
</Specimen>
