<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import { IMPORTANT_NOTIFICATION_EXAMPLES } from '$lib/entities/notification';
	import type { TelegramButtonSettings } from '$lib/entities/notification';
	import type {
		NotificationAudienceCounts,
		NotificationCampaignPage,
		NotificationUserOption
	} from '$lib/server/notifications';
	import {
		AdminNotificationsHeader,
		NotificationCampaignsSection,
		NotificationExamplesSection,
		NotificationSendForm,
		NotificationStatsCards,
		NotificationTabs,
		NotificationTelegramButtonsSection,
		type NotificationAdminCounts
	} from '$lib/features/admin/ui/notifications/notification-parts';
	import {
		AdminMomentsEmpty,
		AdminMomentsHeader,
		MomentPreviewState,
		MomentSubmissionCard,
		type MomentSubmission
	} from '$lib/features/admin/ui/moments/moment-parts';
	import {
		AdminSubscriptionsHeader,
		AdminSubscriptionsSourcesCard,
		SubscriptionNewUserGrantCard,
		SubscriptionPriceCard
	} from '$lib/features/admin/ui/subscriptions/subscription-parts';

	const noop = () => {};

	// Demo props only: the parts are real, the fixtures below stand in for page load data.
	// No server request is made by the board specimens and form actions are not submitted.

	const notificationCounts: NotificationAdminCounts = {
		users: 148,
		notifications: 4320,
		unread: 286,
		updates: 3100,
		payments: 640,
		system: 580
	};

	const users: NotificationUserOption[] = [
		{ id: 'w28-user-1', name: 'Анна Ковалёва', email: 'anna@example.test' },
		{ id: 'w28-user-2', name: 'Илья Петров', email: 'ilya@example.test' }
	];

	const audienceCounts: NotificationAudienceCounts = {
		all: 148,
		premium: 86,
		lifetime: 12,
		none: 50
	};

	const latestChapter = {
		id: 'w28-chapter-1',
		title: 'Глава 12. Северный ветер',
		bookTitle: 'Хроники Тишины',
		volumeTitle: 'Том 2. Начало'
	};

	const campaignPage: NotificationCampaignPage = {
		items: [
			{
				dedupeKey: 'w28-campaign-new-chapter:12',
				kind: 'new_chapter',
				kindLabel: 'Обновления',
				title: 'Глава 12. Северный ветер',
				body: 'Новая глава уже доступна для прослушивания.',
				href: '/book/hroniki-tishiny/volume-2/chapter-12',
				imageUrl: null,
				total: 1240,
				read: 812,
				createdAt: '2026-12-20T10:00:00.000Z'
			},
			{
				dedupeKey: 'w28-campaign-payment:dec',
				kind: 'payment',
				kindLabel: 'Платежи',
				title: 'Подписка Premium успешно продлена',
				body: null,
				href: '/subscription',
				imageUrl: null,
				total: 86,
				read: 86,
				createdAt: '2026-12-18T07:30:00.000Z'
			}
		],
		total: 57,
		page: 1,
		pageSize: 15,
		totalPages: 4,
		q: '',
		kind: 'all',
		sort: 'newest'
	};

	const emptyFilteredCampaigns: NotificationCampaignPage = {
		...campaignPage,
		items: [],
		total: 0,
		totalPages: 1,
		q: 'глава 99',
		kind: 'new_chapter',
		sort: 'largest'
	};

	const telegramButtons: TelegramButtonSettings = {
		primaryOpenEnabled: true,
		ruOpenEnabled: true,
		primaryListenEnabled: true,
		ruListenEnabled: false,
		primaryOpenText: '🌐 Открыть уведомление',
		ruOpenText: '🇷🇺 Открыть уведомление',
		primaryListenText: '🎧 Слушать',
		ruListenText: '🇷🇺🎧 Слушать'
	};

	const telegramOrigins = {
		primary: 'https://hedgehog.inc',
		ru: 'https://ru.hedgehog.inc'
	};

	const telegramOriginsMissing = {
		primary: 'https://hedgehog.inc',
		ru: null
	};

	const pendingSubmission: MomentSubmission = {
		id: 'w28-moment-1',
		userId: 'w28-user-1',
		userName: 'Анна Ковалёва',
		userRole: 'user',
		userTimecodeAccess: 'whitelist',
		chapterId: 'w28-chapter-1',
		chapterTitle: 'Северный ветер',
		chapterNumber: 12,
		chapterAudioUrl: '/audio/demo-chapter.mp3',
		chapterDuration: 1620.5,
		volumeId: 'w28-volume-1',
		volumeTitle: 'Том 2. Начало',
		bookId: 'w28-book-1',
		bookTitle: 'Хроники Тишины',
		versionId: 'default',
		action: 'create',
		targetMomentId: null,
		illustrationId: null,
		illustrationUrl: '/logo.webp',
		illustrationCaption: 'Карта северных земель',
		title: 'Корабль уходит в туман',
		timestampSeconds: 754.4,
		note: 'С этого момента начинается северный поход.',
		status: 'pending',
		reviewComment: null,
		createdAt: new Date('2026-12-23T09:15:00.000Z'),
		reviewedAt: null
	};

	const approvedSubmission: MomentSubmission = {
		...pendingSubmission,
		id: 'w28-moment-2',
		userName: 'Илья Петров',
		userTimecodeAccess: 'blacklist',
		versionId: 'guest-voice',
		illustrationUrl: null,
		illustrationCaption: null,
		title: 'Тихий причал',
		timestampSeconds: 1012,
		note: null,
		status: 'approved',
		reviewComment: 'Уточнил название',
		createdAt: new Date('2026-12-22T16:40:00.000Z'),
		reviewedAt: new Date('2026-12-23T08:00:00.000Z')
	};

	const preview = new MomentPreviewState();
</script>

<Specimen
	file="src/lib/features/admin/ui/notifications/notification-parts/AdminNotificationsHeader.svelte"
	provenance="real"
	note="w28 admin-rest: AdminNotificationsHeader + NotificationStatsCards + NotificationTabs + NotificationSendForm. demo-props: counts 148/4320/286/3100/640/580, users (2), audienceCounts, selectedUserId=null; данные mock."
>
	<StateCell state="рассылка · шапка, счётчики, вкладки и форма" provenance="real">
		<div class="w-[1100px] max-w-full space-y-4">
			<AdminNotificationsHeader />
			<NotificationStatsCards counts={notificationCounts} />
			<NotificationTabs activeTab="send" campaignTotal={57} onTabChange={noop} />
			<NotificationSendForm {audienceCounts} {users} selectedUserId={null} />
		</div>
	</StateCell>
	<StateCell state="рассылка · конкретный пользователь из ?user=" provenance="real">
		<div class="w-[1100px] max-w-full space-y-3">
			<NotificationStatsCards counts={notificationCounts} />
			<NotificationTabs activeTab="campaigns" campaignTotal={57} onTabChange={noop} />
			<NotificationSendForm {audienceCounts} {users} selectedUserId="w28-user-1" />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/notifications/notification-parts/NotificationExamplesSection.svelte"
	provenance="real"
	note="w28 admin-rest: примеры уведомлений (4 реальных примера из entity) с выбором аудитории, формой отправки и ConfirmModal. demo-props: latestChapter/users/audienceCounts mock; target=self по умолчанию."
>
	<StateCell state="примеры · получатель по умолчанию «Только мне»" provenance="real">
		<div class="w-[1100px] max-w-full">
			<NotificationExamplesSection
				examples={IMPORTANT_NOTIFICATION_EXAMPLES}
				{latestChapter}
				{users}
				{audienceCounts}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/notifications/notification-parts/NotificationTelegramButtonsSection.svelte"
	provenance="real"
	note="w28 admin-rest: TelegramButtonRow сгруппированы в два fieldset (Открыть уведомление / Слушать) с четырьмя switch-строками. demo-props: TelegramButtonSettings из DEFAULT-подобных mock-подписей, origins mock."
>
	<StateCell state="кнопки · оба зеркала заданы" provenance="real">
		<div class="w-[1100px] max-w-full">
			<NotificationTelegramButtonsSection {telegramButtons} origins={telegramOrigins} />
		</div>
	</StateCell>
	<StateCell state="кнопки · у RU-зеркала нет адреса (warning)" provenance="real">
		<div class="w-[1100px] max-w-full">
			<NotificationTelegramButtonsSection {telegramButtons} origins={telegramOriginsMissing} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/notifications/notification-parts/NotificationCampaignsSection.svelte"
	provenance="real"
	note="w28 admin-rest: NotificationCampaignsSection — фильтры, список NotificationCampaignRow с полосой прочитанного, удаление и PaginationBar; пустое состояние с активным поиском. demo-props: campaignPage (2 строки, total 57) mock."
>
	<StateCell state="рассылки · список, фильтры и пагинация" provenance="real">
		<div class="w-[1100px] max-w-full">
			<NotificationCampaignsSection campaigns={campaignPage} onApply={noop} />
		</div>
	</StateCell>
	<StateCell state="рассылки · пусто, фильтры активны" provenance="real">
		<div class="w-[1100px] max-w-full">
			<NotificationCampaignsSection campaigns={emptyFilteredCampaigns} onApply={noop} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/moments/moment-parts/MomentSubmissionCard.svelte"
	provenance="real"
	note="w28 admin-rest: AdminMomentsHeader (3 статуса), AdminMomentsEmpty и MomentSubmissionCard — MomentSubmissionHeader (бейджи/доступ), MomentTimecodeAccessActions, MomentAudioPreview, MomentReviewForm/MomentReviewSummary. demo-props: pending/approved submissions и preview — mock."
>
	<StateCell state="моменты · шапка и пустой раздел" provenance="real">
		<div class="w-[1100px] max-w-full space-y-4">
			<AdminMomentsHeader status="approved" pendingCount={3} onStatusChange={noop} />
			<AdminMomentsEmpty />
		</div>
	</StateCell>
	<StateCell state="моменты · pending: превью, таймкод и доступ" provenance="real">
		<div class="w-[1100px] max-w-full space-y-4">
			<AdminMomentsHeader status="pending" pendingCount={3} onStatusChange={noop} />
			<MomentSubmissionCard submission={pendingSubmission} isFullAdmin={true} {preview} />
		</div>
	</StateCell>
	<StateCell state="моменты · approved: сводка без формы" provenance="real">
		<div class="w-[1100px] max-w-full">
			<MomentSubmissionCard submission={approvedSubmission} isFullAdmin={false} {preview} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/subscriptions/subscription-parts/SubscriptionPriceCard.svelte"
	provenance="real"
	note="w28 admin-rest: AdminSubscriptionsHeader + SubscriptionPriceCard (SubscriptionPriceScopePicker) + SubscriptionNewUserGrantCard (Switch + days) + AdminSubscriptionsSourcesCard. demo-props: price=7, grant enabled=true days=14; данные mock."
>
	<StateCell state="подписки · цена дня, подписка новым и источники" provenance="real">
		<div class="w-[1100px] max-w-full space-y-4">
			<AdminSubscriptionsHeader />
			<SubscriptionPriceCard price={7} />
			<SubscriptionNewUserGrantCard enabled={true} days={14} />
			<AdminSubscriptionsSourcesCard />
		</div>
	</StateCell>
</Specimen>
