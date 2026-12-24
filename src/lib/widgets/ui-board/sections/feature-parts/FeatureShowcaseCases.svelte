<script lang="ts">
	import { resolve } from '$app/paths';
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import type { ShowcaseBook, UserNotification } from '$lib/shared/types';
	import type { OfflineChapter, OfflineIllustration } from '$lib/features/offline-db';
	import { strings } from '$lib/shared/constants';
	import {
		ShowcaseBackgroundSlide,
		ShowcaseScrollControls
	} from '$lib/features/showcase/ui/showcase-parts';
	import {
		NotificationItem,
		NotificationsEmptyState,
		NotificationsFilterTabs,
		NotificationsToolbar,
		NotificationThumb
	} from '$lib/features/notifications/ui/notification-parts';
	import {
		MomentSubmissionForm,
		MomentSubmissionSuccess
	} from '$lib/features/moments/ui/moment-parts';

	const noop = () => {};

	// Demo-props: showcase books with the same shape as the home page loader output.
	const showcaseBooks: ShowcaseBook[] = [
		{
			id: 'w30-showcase-1',
			title: 'Северный тракт',
			description: 'История о зимней дороге, старых картах и голосах за окном.',
			bgImage: '/logo.webp',
			bgBlurhash: null,
			bgVideo: null
		},
		{
			id: 'w30-showcase-2',
			title: 'Огни на том берегу',
			description: 'Продолжение истории: зима, старый тракт и голоса в темноте.',
			bgImage: '/logo.webp',
			bgBlurhash: null,
			bgVideo: null
		},
		{
			id: 'w30-showcase-3',
			title: 'Тишина за рекой',
			description: 'Заключительный том: то, что осталось за порогом.',
			bgImage: '/logo.webp',
			bgBlurhash: null,
			bgVideo: null
		}
	];
	const emptyShowcaseBook: ShowcaseBook = {
		id: 'w30-showcase-empty',
		title: 'Без фона',
		description: '',
		bgImage: null,
		bgBlurhash: null,
		bgVideo: null
	};

	const notificationTabs = [
		{ id: 'updates' as const, label: strings.notifications.updates, count: 3 },
		{ id: 'broadcasts' as const, label: strings.notifications.broadcasts, count: 0 },
		{ id: 'proposals' as const, label: strings.notifications.proposals, count: 1 },
		{ id: 'important' as const, label: strings.notifications.important, count: 2 }
	];
	const importantTabs = [
		{ id: 'payment' as const, label: 'Платежи', count: 1 },
		{ id: 'system' as const, label: 'Системное', count: 1 }
	];

	const demoNewChapter: UserNotification = {
		id: 'w30-notification-1',
		kind: 'new_chapter',
		chapterId: 'w30-chapter-2',
		chapterTitle: 'Огни на том берегу',
		chapterNumber: 2,
		volumeId: 'w30-volume',
		volumeTitle: 'Эхо северных лесов',
		bookId: 'w30-book',
		bookTitle: 'Северный тракт',
		title: 'Глава 2. Огни на том берегу',
		body: null,
		href: '/books',
		imageUrl: null,
		coverUrl: '/logo.webp',
		coverBlurhash: null,
		createdAt: '2026-01-05T10:00:00.000Z',
		readAt: null
	};
	const demoPayment: UserNotification = {
		id: 'w30-notification-2',
		kind: 'payment',
		chapterId: null,
		chapterTitle: null,
		chapterNumber: null,
		volumeId: null,
		volumeTitle: null,
		bookId: null,
		bookTitle: null,
		title: 'Подписка продлена',
		body: 'Доступ к трансляциям активен до 01.03.2026.',
		href: '/subscription',
		imageUrl: null,
		coverUrl: null,
		coverBlurhash: null,
		createdAt: '2026-01-05T12:00:00.000Z',
		readAt: '2026-01-05T13:00:00.000Z'
	};
	const demoBroadcast: UserNotification = {
		...demoNewChapter,
		id: 'w30-notification-3',
		kind: 'broadcast_official',
		title: 'Сегодня в эфире: чтение второй главы',
		body: 'Начало в 20:00 по Москве.',
		href: '/broadcasts',
		chapterTitle: null,
		chapterId: null,
		chapterNumber: null,
		coverUrl: null
	};

	const thumbKinds = [
		'payment',
		'system',
		'proposal',
		'broadcast_official',
		'new_chapter'
	] as const;

	const momentChapters: OfflineChapter[] = [
		{
			id: 'w30-moment-ch-1',
			volumeId: 'w30-moment-vol-1',
			chapterNumber: 1,
			parentChapterId: null,
			partOrder: null,
			title: 'Пролог. Дорога в снегу',
			audioUrl: '',
			durationSeconds: 1532,
			audioSizeBytes: null,
			telegramPostUrl: null,
			likesCount: 12
		},
		{
			id: 'w30-moment-ch-2',
			volumeId: 'w30-moment-vol-1',
			chapterNumber: 2,
			parentChapterId: null,
			partOrder: null,
			title: 'Огни на том берегу',
			audioUrl: '',
			durationSeconds: 1418,
			audioSizeBytes: null,
			telegramPostUrl: null,
			likesCount: 21
		},
		{
			id: 'w30-moment-ch-3',
			volumeId: 'w30-moment-vol-2',
			chapterNumber: 1,
			parentChapterId: null,
			partOrder: null,
			title: 'Тишина за поворотом',
			audioUrl: '',
			durationSeconds: 1264,
			audioSizeBytes: null,
			telegramPostUrl: null,
			likesCount: 9
		}
	];
	const momentIllustrations: OfflineIllustration[] = [
		{
			id: 'w30-moment-ill-1',
			volumeId: 'w30-moment-vol-1',
			imageUrl: '/logo.webp',
			blurhash: null,
			caption: 'Старая карта тракта',
			sortOrder: 1
		},
		{
			id: 'w30-moment-ill-2',
			volumeId: 'w30-moment-vol-1',
			imageUrl: '/logo.webp',
			blurhash: null,
			caption: 'Огни на том берегу',
			sortOrder: 2
		}
	];
	const momentVolumeTitles: Record<string, string> = {
		'w30-moment-vol-1': 'Эхо северных лесов',
		'w30-moment-vol-2': 'Тишина за рекой'
	};

	let formChapterId = $state('w30-moment-ch-2');
	let formTimestampSeconds = $state(125);
	let formTitle = $state('Встреча на тракте');
	let formNote = $state('');
	let formIllustrationId = $state('w30-moment-ill-1');

	let errorChapterId = $state('w30-moment-ch-1');
	let errorTimestampSeconds = $state(0);
	let errorTitle = $state('');
	let errorNote = $state('');

	function toggleFormIllustration(id: string) {
		formIllustrationId = formIllustrationId === id ? '' : id;
	}
	function preventSubmit(event: SubmitEvent) {
		event.preventDefault();
	}
</script>

<Specimen
	file="src/lib/features/showcase/ui/showcase-parts/ShowcaseScrollControls.svelte"
	provenance="real"
	note="w30 feature-showcase: стрелки скролла showcase; demo-props: три фиктивные книги, onNavigate noop"
>
	<div class="ub-state-grid">
		<StateCell state="index 1 · обе стрелки" provenance="real">
			<div
				class="relative h-72 w-[560px] max-w-full overflow-hidden rounded-2xl border border-border/40 bg-muted/30"
			>
				<ShowcaseScrollControls books={showcaseBooks} currentIndex={1} onNavigate={noop} />
			</div>
		</StateCell>
		<StateCell state="index 0 · только вниз" provenance="real">
			<div
				class="relative h-72 w-[560px] max-w-full overflow-hidden rounded-2xl border border-border/40 bg-muted/30"
			>
				<ShowcaseScrollControls books={showcaseBooks} currentIndex={0} onNavigate={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/showcase/ui/showcase-parts/ShowcaseBackgroundSlide.svelte"
	provenance="real"
	note="w30 feature-showcase: слой фона слайда (BlurhashImage/градиент); demo-props: /logo.webp и пустой фон, video не задан"
>
	<div class="ub-state-grid">
		<StateCell state="active · image" provenance="real">
			<div
				class="relative h-64 w-[560px] max-w-full overflow-hidden rounded-2xl border border-border/40"
			>
				<ShowcaseBackgroundSlide
					book={showcaseBooks[0]}
					index={0}
					active={true}
					isVideoPlaying={false}
					videoReady={false}
					videoSrc=""
					onVideoElement={noop}
					onVideoError={noop}
					onVideoReady={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="active · gradient fallback" provenance="real">
			<div
				class="relative h-64 w-[560px] max-w-full overflow-hidden rounded-2xl border border-border/40"
			>
				<ShowcaseBackgroundSlide
					book={emptyShowcaseBook}
					index={0}
					active={true}
					isVideoPlaying={false}
					videoReady={false}
					videoSrc=""
					onVideoElement={noop}
					onVideoError={noop}
					onVideoReady={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/notifications/ui/notification-parts/NotificationsFilterTabs.svelte"
	provenance="real"
	note="w30 notifications: вкладки категорий и важных типов через NotificationFilterTab; demo-props: счётчики фиктивные, onSelect noop"
>
	<div class="ub-state-grid">
		<StateCell state="updates · активная вкладка" provenance="real">
			<div class="w-[620px] max-w-full">
				<NotificationsFilterTabs
					tabs={notificationTabs}
					{importantTabs}
					category="updates"
					importantKind={null}
					baseHref={resolve('/notifications')}
					onSelect={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="important · payment" provenance="real">
			<div class="w-[620px] max-w-full">
				<NotificationsFilterTabs
					tabs={notificationTabs}
					{importantTabs}
					category="important"
					importantKind="payment"
					baseHref={resolve('/notifications')}
					onSelect={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/notifications/ui/notification-parts/NotificationsToolbar.svelte"
	provenance="real"
	note="w30 notifications: фильтр, массовые действия и меню; demo-props: счётчики выбора и unread фиктивные, все колбэки noop"
>
	<div class="ub-state-grid">
		<StateCell state="unread · без выбора" provenance="real">
			<div class="w-[720px] max-w-full">
				<NotificationsToolbar
					isReadFilter={false}
					selectedCount={0}
					unreadCount={5}
					marking={false}
					deleting={false}
					onFilterChange={noop}
					onMarkSelected={noop}
					onDeleteSelected={noop}
					onMarkAllRead={noop}
					onOpenSettings={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="read · выбрано 2" provenance="real">
			<div class="w-[720px] max-w-full">
				<NotificationsToolbar
					isReadFilter={true}
					selectedCount={2}
					unreadCount={5}
					marking={false}
					deleting={false}
					onFilterChange={noop}
					onMarkSelected={noop}
					onDeleteSelected={noop}
					onMarkAllRead={noop}
					onOpenSettings={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="marking · disabled" provenance="real">
			<div class="w-[720px] max-w-full">
				<NotificationsToolbar
					isReadFilter={false}
					selectedCount={2}
					unreadCount={5}
					marking={true}
					deleting={false}
					onFilterChange={noop}
					onMarkSelected={noop}
					onDeleteSelected={noop}
					onMarkAllRead={noop}
					onOpenSettings={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/notifications/ui/notification-parts/NotificationItem.svelte"
	provenance="real"
	note="w30 notifications: строка уведомления с обложкой/иконкой и чекбоксом; demo-props: фиктивные UserNotification, здесь же NotificationThumb и NotificationsEmptyState"
>
	<div class="ub-state-grid">
		<StateCell state="unread · new_chapter" provenance="real">
			<ul class="w-[620px] max-w-full space-y-2">
				<NotificationItem
					item={demoNewChapter}
					selected={false}
					onToggleSelected={noop}
					onOpen={noop}
				/>
			</ul>
		</StateCell>
		<StateCell state="read · payment" provenance="real">
			<ul class="w-[620px] max-w-full space-y-2">
				<NotificationItem
					item={demoPayment}
					selected={true}
					onToggleSelected={noop}
					onOpen={noop}
				/>
			</ul>
		</StateCell>
		<StateCell state="broadcast · без обложки" provenance="real">
			<ul class="w-[620px] max-w-full space-y-2">
				<NotificationItem
					item={demoBroadcast}
					selected={false}
					onToggleSelected={noop}
					onOpen={noop}
				/>
			</ul>
		</StateCell>
		<StateCell state="NotificationThumb · все виды" provenance="real">
			<div class="flex flex-wrap gap-2">
				{#each thumbKinds as kind (kind)}
					<NotificationThumb {kind} coverUrl={null} coverBlurhash={null} alt="" />
				{/each}
			</div>
		</StateCell>
		<StateCell state="empty · прочитанные" provenance="real">
			<div class="w-[560px] max-w-full">
				<NotificationsEmptyState
					category="proposals"
					importantKind={null}
					isReadFilter={true}
					onShowUnread={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/moments/ui/moment-parts/MomentSubmissionForm.svelte"
	provenance="real"
	note="w30 moments: форма предложения таймкода (MomentChapterSelect + MomentIllustrationPicker); demo-props: фиктивные главы/иллюстрации, bindable значения доски"
>
	<div class="ub-state-grid">
		<StateCell state="filled · глава и иллюстрация" provenance="real">
			<div class="w-[520px] max-w-full rounded-2xl border border-border/60 bg-background p-4">
				<MomentSubmissionForm
					error=""
					submitting={false}
					bind:chapterId={formChapterId}
					bind:timestampSeconds={formTimestampSeconds}
					bind:title={formTitle}
					bind:note={formNote}
					selectedIllustrationId={formIllustrationId}
					chapters={momentChapters}
					illustrations={momentIllustrations}
					volumeTitles={momentVolumeTitles}
					maxDuration={1418}
					onSelectIllustration={toggleFormIllustration}
					onsubmit={preventSubmit}
					onCancel={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="validation error · пустое название" provenance="real">
			<div class="w-[520px] max-w-full rounded-2xl border border-border/60 bg-background p-4">
				<MomentSubmissionForm
					error="Укажите название момента"
					submitting={false}
					bind:chapterId={errorChapterId}
					bind:timestampSeconds={errorTimestampSeconds}
					bind:title={errorTitle}
					bind:note={errorNote}
					selectedIllustrationId=""
					chapters={momentChapters}
					illustrations={momentIllustrations}
					volumeTitles={momentVolumeTitles}
					maxDuration={1532}
					onSelectIllustration={noop}
					onsubmit={preventSubmit}
					onCancel={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="submitted · успех" provenance="real">
			<div class="w-[520px] max-w-full rounded-2xl border border-border/60 bg-background p-4">
				<MomentSubmissionSuccess onProposeMore={noop} onClose={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>
