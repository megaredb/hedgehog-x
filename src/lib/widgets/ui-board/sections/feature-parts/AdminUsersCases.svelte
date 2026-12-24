<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import type { SubscriptionSummary } from '$lib/entities/subscription';
	import type { PresenceUserState } from '$lib/shared/lib/presence';
	import type { DiscordStatus, TelegramStatus } from '$lib/server/integrations/status';
	import {
		AdminBoostyIntegrationCard,
		AdminDiscordIntegrationCard,
		AdminIntegrationsStatusBanner,
		AdminTelegramIntegrationCard,
		AdminUserAdjustModal,
		AdminUserAuthorModal,
		AdminUserCard,
		AdminUserDetailsModal,
		AdminUserGrantModal,
		AdminUserRoleModal,
		AdminUsersFilters,
		AdminUsersHeader,
		AdminUsersSubscriptionsSummary,
		type AdminUserHandlers,
		type IntegrationsConfig,
		type SubscriptionConfig,
		type SubscriptionCounts,
		type UserDonation,
		type UserEvent,
		type UserRow,
		type UsersFilters
	} from '$lib/features/admin/ui/users/users-parts';

	const noop = () => {};

	// Demo props only: the components are real, the fixtures below replace page data.
	const demoHandlers: AdminUserHandlers = {
		onGrant: noop,
		onOpenDetails: noop,
		onAdjust: noop,
		onRoleChange: noop,
		onMakeAuthor: noop,
		onSetProfile: noop,
		onSetTimecodeAccess: noop,
		onNotify: noop
	};

	const demoCounts: SubscriptionCounts = {
		active: 6,
		boosty: 3,
		expiring: 2,
		lifetime: 1,
		blocked: 1
	};

	const demoConfig: SubscriptionConfig = {
		telegramConfigured: true,
		discordConfigured: true,
		telegramChatConfigured: true,
		discordGuildConfigured: true,
		discordBotConfigured: true,
		boostyBlogUrl: 'https://boosty.to/hedgehoginc',
		boostyBlogName: 'hedgehoginc',
		boostyConfigured: true
	};

	const demoFilters: UsersFilters = {
		q: '',
		role: 'all',
		provider: 'all',
		sort: 'newest',
		subscription: 'active',
		online: false
	};

	const demoActiveSummary: SubscriptionSummary = {
		active: true,
		isLifetime: false,
		blocked: false,
		blockedReason: null,
		revoked: false,
		revokedDaysLeft: null,
		expiresAt: new Date('2027-01-12T10:00:00Z'),
		expiredAt: null,
		daysLeft: 19,
		source: 'manual',
		boostyActive: true,
		telegramActive: true,
		discordActive: true,
		telegramCheckedAt: new Date('2026-12-24T09:00:00Z'),
		discordCheckedAt: new Date('2026-12-24T09:00:00Z')
	};

	const demoUser: UserRow = {
		id: 'w25-demo-user-1',
		name: 'Анна Ковалёва',
		role: 'user',
		createdAt: new Date('2025-09-03T08:15:00Z'),
		image: null,
		customAvatar: null,
		telegramAvatar: null,
		discordAvatar: null,
		telegramOidcUsername: 'anna_k',
		discordUsername: 'anna_k',
		includeInStats: true,
		timecodeAccess: 'whitelist',
		telegramId: '100000001',
		discordId: '200000002',
		identityId: '100000001',
		providers: ['telegram-oidc', 'discord'],
		developerLink: null,
		translatorLink: null,
		subscription: demoActiveSummary,
		donations: {
			totalRub: 4200,
			donationsCount: 7,
			lastDonationAt: new Date('2026-12-20T18:00:00Z')
		}
	};

	const demoAuthor: UserRow = {
		...demoUser,
		id: 'w25-demo-user-2',
		name: 'Мария Соколова',
		role: 'author',
		identityId: '300000003',
		telegramId: null,
		discordId: '300000003',
		providers: ['discord'],
		includeInStats: false,
		timecodeAccess: 'default',
		subscription: undefined
	};

	const demoBlocked: UserRow = {
		...demoUser,
		id: 'w25-demo-user-3',
		name: 'Илья Петров',
		identityId: '400000004',
		subscription: {
			...demoActiveSummary,
			active: false,
			blocked: true,
			blockedReason: 'Нарушение правил',
			daysLeft: null,
			telegramActive: false,
			discordActive: false
		}
	};

	const demoPresence: PresenceUserState = {
		listening: true,
		track: { title: 'Тени над Невой', kind: 'chapter', isPlaying: true },
		lastSeenAt: 1766570000000
	};

	const demoEvents: UserEvent[] = [
		{
			id: 'w25-event-1',
			type: 'grant',
			source: 'manual',
			days: 30,
			amountRub: null,
			pricePerDay: 7,
			beforeExpiresAt: null,
			afterExpiresAt: null,
			beforeLifetime: null,
			afterLifetime: false,
			provider: null,
			externalId: null,
			note: 'Продление подписки',
			createdAt: new Date('2026-12-20T18:00:00Z')
		},
		{
			id: 'w25-event-2',
			type: 'donation',
			source: 'boosty',
			days: null,
			amountRub: 1500,
			pricePerDay: 7,
			beforeExpiresAt: null,
			afterExpiresAt: null,
			beforeLifetime: null,
			afterLifetime: null,
			provider: 'telegram',
			externalId: 'tg-100000001',
			note: null,
			createdAt: new Date('2026-12-19T12:30:00Z')
		}
	];

	const demoDonations: UserDonation[] = [
		{
			id: 'w25-donation-1',
			amountRub: 1500,
			source: 'boosty',
			note: 'Ежегодная поддержка',
			createdAt: new Date('2026-12-19T12:30:00Z')
		}
	];

	const demoTelegram: TelegramStatus = {
		configured: true,
		bot: { id: 1, username: 'hedgehog_bot', first_name: 'HEDGEHOG' },
		chat: { id: -1001234567, type: 'supergroup', title: 'HEDGEHOG.INC' },
		webhook: {
			url: 'https://hedgehog-inc.localhost/api/telegram/webhook',
			pending: 2,
			lastError: null,
			allowed: []
		},
		error: null
	};

	const demoDiscord: DiscordStatus = {
		configured: true,
		mode: 'bot',
		bot: { id: '1', username: 'hedgehog' },
		guild: { id: '2', name: 'HEDGEHOG.INC' },
		roles: [{ id: '3', name: 'Подписчик' }],
		oauthCheck: null,
		error: null
	};

	const demoIntegrationConfig: IntegrationsConfig = {
		telegramConfigured: true,
		discordConfigured: true,
		telegramChatConfigured: true,
		discordGuildConfigured: true,
		discordBotConfigured: true,
		boostyBlogUrl: demoConfig.boostyBlogUrl,
		boostyBlogName: demoConfig.boostyBlogName,
		boostyConfigured: true
	};

	let detailsOpen = $state(true);
</script>

<Specimen
	file="src/lib/features/admin/ui/users/users-parts/AdminUsersHeader.svelte"
	provenance="real"
	note="w25 admin-users: AdminUsersHeader + AdminUsersSubscriptionsSummary (счётчики подписок и статус источников). demo-props: 12 из 148, counts 6/3/2/1/1, оба источника настроены; данные mock."
>
	<StateCell state="шапка · счётчики подписок" provenance="real">
		<div class="w-[1100px] max-w-full space-y-4">
			<AdminUsersHeader filteredTotalCount={12} totalUsers={148} />
			<AdminUsersSubscriptionsSummary counts={demoCounts} config={demoConfig} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/users/users-parts/AdminUsersFilters.svelte"
	provenance="real"
	note="w25 admin-users: поиск, роль, провайдеры (два — radio-табы), сортировка, вкладки подписки со счётчиками и online-switch. demo-props: subscription=active, два провайдера, q='', обработчики no-op; данные mock."
>
	<StateCell state="фильтры · вкладки подписки и online-switch" provenance="real">
		<div class="w-[1100px] max-w-full">
			<AdminUsersFilters
				filters={demoFilters}
				providers={['telegram-oidc', 'discord']}
				selectedUserId={null}
				counts={demoCounts}
				baseCount={148}
				onSubmit={noop}
				onSubscriptionFilter={noop}
				onOnlineFilter={noop}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/users/users-parts/AdminUserCard.svelte"
	provenance="real"
	note="w25 admin-users: строка пользователя — AdminUserIdentity (бейджи роли/статуса/presence), AdminUserSourceBadges и AdminUserActions (grant, detail, меню). demo-props: три mock-пользователя; обработчики no-op."
>
	<div class="ub-state-grid">
		<StateCell state="активная · presence и Telegram/Discord" provenance="real">
			<div class="w-[1100px] max-w-full">
				<AdminUserCard
					user={demoUser}
					presence={demoPresence}
					isSelf={true}
					currentUserRole="admin"
					handlers={demoHandlers}
				/>
			</div>
		</StateCell>
		<StateCell state="автор · без действий подписки" provenance="real">
			<div class="w-[1100px] max-w-full">
				<AdminUserCard
					user={demoAuthor}
					presence={null}
					isSelf={false}
					currentUserRole="admin"
					handlers={demoHandlers}
				/>
			</div>
		</StateCell>
		<StateCell state="заблокирован" provenance="real">
			<div class="w-[1100px] max-w-full">
				<AdminUserCard
					user={demoBlocked}
					presence={null}
					isSelf={false}
					currentUserRole="admin"
					handlers={demoHandlers}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/users/users-parts/AdminUserDetailsModal.svelte"
	provenance="real"
	note="w25 admin-users: detail-панель — AdminUserDetailSubscription (действия подписки), статистика донатов, AdminUserDonationsList и AdminUserEventsList. demo-props: user/events/donations mock; inline-превью через modal=false и portalProps.disabled."
>
	<StateCell state="detail · подписка, донаты и события" provenance="real">
		<div class="ub-inline-modal ub-inline-modal--tall ub-feature-modal-frame">
			<AdminUserDetailsModal
				bind:open={detailsOpen}
				user={demoUser}
				events={demoEvents}
				donations={demoDonations}
				onClose={noop}
				onGrant={noop}
				onAdjust={noop}
				modal={false}
				portalProps={{ disabled: true }}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/users/users-parts/AdminUserGrantModal.svelte"
	provenance="real"
	note="w25 admin-users: модалки grant / adjust / role / author — реальные формы use:enhance с demo-props; inline-превью (modal=false, portalProps.disabled); user mock, price=7, обработчики no-op."
>
	<div class="ub-state-grid">
		<StateCell state="grant · ручной грант 30 дней" provenance="real">
			<div class="ub-inline-modal ub-inline-modal--tall ub-feature-modal-frame">
				<AdminUserGrantModal
					user={demoUser}
					price={7}
					onClose={noop}
					modal={false}
					portalProps={{ disabled: true }}
				/>
			</div>
		</StateCell>
		<StateCell state="adjust · корректировка срока и донатов" provenance="real">
			<div class="ub-inline-modal ub-inline-modal--tall ub-feature-modal-frame">
				<AdminUserAdjustModal
					user={demoUser}
					onClose={noop}
					modal={false}
					portalProps={{ disabled: true }}
				/>
			</div>
		</StateCell>
		<StateCell state="role · смена роли admin ↔ user" provenance="real">
			<div class="ub-inline-modal ub-inline-modal--tall ub-feature-modal-frame">
				<AdminUserRoleModal
					target={demoUser}
					role="admin"
					onClose={noop}
					modal={false}
					portalProps={{ disabled: true }}
				/>
			</div>
		</StateCell>
		<StateCell state="author · назначение автора" provenance="real">
			<div class="ub-inline-modal ub-inline-modal--tall ub-feature-modal-frame">
				<AdminUserAuthorModal
					target={demoUser}
					authorUser={{ id: demoAuthor.id, name: demoAuthor.name }}
					onClose={noop}
					modal={false}
					portalProps={{ disabled: true }}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/users/users-parts/AdminTelegramIntegrationCard.svelte"
	provenance="real"
	note="w25 admin-users: интеграции — AdminTelegramIntegrationCard, AdminDiscordIntegrationCard, AdminBoostyIntegrationCard и AdminIntegrationsStatusBanner. demo-props: статусы/конфиг mock; loading=true показывает StateCell состояния загрузки, реальная загрузка не выполняется."
>
	<div class="ub-state-grid">
		<StateCell state="интеграции · Telegram, Discord, Boosty" provenance="real">
			<div class="flex w-[1100px] max-w-full flex-col gap-4">
				<div class="grid gap-4 lg:grid-cols-2">
					<AdminTelegramIntegrationCard
						config={demoIntegrationConfig}
						telegram={demoTelegram}
						loading={false}
						onRefresh={noop}
					/>
					<AdminDiscordIntegrationCard
						config={demoIntegrationConfig}
						discord={demoDiscord}
						loading={false}
						onRefresh={noop}
					/>
				</div>
				<AdminBoostyIntegrationCard
					config={demoIntegrationConfig}
					telegram={demoTelegram}
					discord={demoDiscord}
				/>
			</div>
		</StateCell>
		<StateCell state="статус · загрузка" provenance="real">
			<div class="w-[1100px] max-w-full">
				<AdminIntegrationsStatusBanner loading={true} statusError="" formError={null} />
			</div>
		</StateCell>
	</div>
</Specimen>
