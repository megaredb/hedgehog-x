<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import type { AdminBroadcastsPageData } from '$lib/server/admin-broadcasts-page';
	import type { BroadcastListItemSnapshot } from '$lib/entities/broadcast';
	import type { PickerBook, PickerChapter } from '$lib/shared/types';
	import {
		AdminBroadcastCreateCard,
		AdminBroadcastEditorCard,
		AdminBroadcastNewHeader,
		AdminBroadcastsAccessCard,
		AdminBroadcastsHeader,
		AdminBroadcastsListCard,
		AdminBroadcastsPaginationBar,
		AdminBroadcastsStats,
		AdminBroadcastsToolbar
	} from '$lib/features/admin/ui/broadcasts/broadcast-parts';
	import { demoLibrary as boardDemoLibrary } from '../broadcast-parts/data';

	type Row = AdminBroadcastsPageData['broadcasts'][number];
	type Stats = AdminBroadcastsPageData['stats'];
	type Pagination = AdminBroadcastsPageData['pagination'];

	const noop = () => {};

	// Demo props only: the parts are real, the fixtures below stand in for page load data.
	// No server request is made by the board specimens and form actions are not submitted.
	const demoItems: BroadcastListItemSnapshot[] = [
		{
			id: 'w27-item-1',
			position: 0,
			chapterId: 'demo-ch-1',
			versionId: 'default',
			title: 'Эхо в коридоре',
			chapterNumber: 1,
			volumeId: 'demo-vol-1',
			volumeTitle: 'Начало',
			bookId: 'demo-book-1',
			bookTitle: 'Хроники Тишины',
			durationSeconds: 1620
		},
		{
			id: 'w27-item-2',
			position: 1,
			chapterId: 'demo-ch-2',
			versionId: 'default',
			title: 'Тень за дверью',
			chapterNumber: 2,
			volumeId: 'demo-vol-1',
			volumeTitle: 'Начало',
			bookId: 'demo-book-1',
			bookTitle: 'Хроники Тишины',
			durationSeconds: 2100
		},
		{
			id: 'w27-item-3',
			position: 2,
			chapterId: 'demo-ch-3',
			versionId: 'default',
			title: 'Северный ветер',
			chapterNumber: 3,
			volumeId: 'demo-vol-1',
			volumeTitle: 'Начало',
			bookId: 'demo-book-1',
			bookTitle: 'Хроники Тишины',
			durationSeconds: 1800
		},
		{
			id: 'w27-item-4',
			position: 3,
			chapterId: 'demo-ch-4',
			versionId: 'default',
			title: 'Тихий причал',
			chapterNumber: 4,
			volumeId: 'demo-vol-1',
			volumeTitle: 'Начало',
			bookId: 'demo-book-1',
			bookTitle: 'Хроники Тишины',
			durationSeconds: 1260
		}
	];

	const extraChapter: PickerChapter = {
		id: 'demo-ch-4',
		title: 'Тихий причал',
		chapterNumber: 4,
		durationSeconds: 1260,
		published: true,
		versions: [
			{ versionId: 'default', title: 'Основная озвучка', label: 'Основная', durationSeconds: 1260 }
		]
	};

	// The board library exposes three chapters; the admin demo adds the fourth listed chapter.
	const demoLibrary: PickerBook[] = boardDemoLibrary.map((book) => ({
		...book,
		volumes: book.volumes.map((volume) => ({
			...volume,
			chapters: [...volume.chapters, extraChapter]
		}))
	}));

	const demoStats: Stats = {
		total: 12,
		live: 2,
		scheduled: 4,
		ended: 6,
		views: 1240,
		uniqueViewers: 412,
		messages: 138
	};

	const demoPagination: Pagination = { page: 2, pageSize: 25, total: 62, totalPages: 3 };

	const demoViewerNames = [
		'Анна Ковалёва',
		'Илья Петров',
		'Мария Соколова',
		'Олег Смирнов',
		'Дарья Волкова',
		'Никита Орлов',
		'Ева Лебедева',
		'Роман Титов'
	];
	const demoViewers = demoViewerNames.map((name, index) => ({
		id: `w27-viewer-${index + 1}`,
		name
	}));
	const demoPeople = demoViewerNames.slice(0, 3).map((name, index) => ({
		id: `w27-person-${index + 1}`,
		name
	}));

	const demoDuration = demoItems.reduce((total, item) => total + item.durationSeconds, 0);

	const baseRow: Row = {
		id: 'w27-broadcast-base',
		title: 'Новая трансляция',
		description: 'Читаем фрагмент, разбираем любимые моменты и отвечаем на вопросы слушателей.',
		coverUrl: null,
		scheduledStartAt: new Date('2026-12-26T18:00:00Z'),
		startedAt: null,
		endedAt: null,
		saveRecording: true,
		publishAfterEnd: true,
		chatEnabled: true,
		publishedAt: null,
		hostUserId: null,
		hostName: null,
		versionId: 'default',
		chapterId: demoItems[0].chapterId,
		chapterTitle: demoItems[0].title,
		durationSeconds: demoDuration,
		volumeId: 'demo-vol-1',
		volumeTitle: 'Начало',
		bookId: 'demo-book-1',
		bookTitle: 'Хроники Тишины',
		items: demoItems,
		currentItemId: demoItems[0].id,
		itemCount: demoItems.length,
		itemsPreview: demoItems.slice(0, 3),
		itemsHiddenCount: demoItems.length - 3,
		currentItem: demoItems[0],
		kind: 'scheduled',
		listeners: 0,
		views: 0,
		uniqueViewers: 0,
		messageCount: 0,
		reactionCount: 0,
		illustrationCount: 0,
		people: [],
		viewers: []
	};

	const now = Date.now();

	const liveRow: Row = {
		...baseRow,
		id: 'w27-broadcast-live',
		title: 'Ночь у костра: главы 1–4',
		coverUrl: '/logo.webp',
		scheduledStartAt: new Date(now - 28 * 60 * 1000),
		startedAt: new Date(now - 28 * 60 * 1000),
		currentItemId: demoItems[1].id,
		currentItem: demoItems[1],
		kind: 'live',
		listeners: 27,
		views: 128,
		uniqueViewers: 96,
		messageCount: 58,
		reactionCount: 140,
		illustrationCount: 8,
		people: demoPeople,
		viewers: demoViewers
	};

	const scheduledRow: Row = {
		...baseRow,
		id: 'w27-broadcast-scheduled',
		title: 'Утренний эфир: «Северный ветер»',
		scheduledStartAt: new Date(now + 3 * 60 * 60 * 1000),
		currentItemId: demoItems[2].id,
		currentItem: demoItems[2]
	};

	const endedRow: Row = {
		...baseRow,
		id: 'w27-broadcast-ended',
		title: 'Вечер чтения: главы 1–4',
		coverUrl: '/logo.webp',
		scheduledStartAt: new Date(now - 3 * 24 * 60 * 60 * 1000),
		startedAt: new Date(now - 3 * 24 * 60 * 60 * 1000),
		endedAt: new Date(now - 3 * 24 * 60 * 60 * 1000 + demoDuration * 1000),
		kind: 'ended',
		views: 342,
		uniqueViewers: 180,
		messageCount: 127,
		reactionCount: 305,
		illustrationCount: 12,
		viewers: demoViewers.slice(0, 5)
	};

	const publishedRow: Row = {
		...baseRow,
		id: 'w27-broadcast-published',
		title: 'Запись эфира: «Тень за дверью»',
		scheduledStartAt: new Date(now - 10 * 24 * 60 * 60 * 1000),
		startedAt: new Date(now - 10 * 24 * 60 * 60 * 1000),
		endedAt: new Date(now - 10 * 24 * 60 * 60 * 1000 + demoDuration * 1000),
		publishedAt: new Date(now - 9 * 24 * 60 * 60 * 1000),
		chatEnabled: false,
		hostUserId: 'w27-host-1',
		hostName: 'Анна Ковалёва',
		kind: 'published',
		views: 812,
		uniqueViewers: 430,
		messageCount: 204,
		reactionCount: 512,
		illustrationCount: 16,
		viewers: demoViewers.slice(0, 6)
	};

	const demoRows: Row[] = [liveRow, scheduledRow, endedRow, publishedRow];

	const demoFeatureSettings: AdminBroadcastsPageData['featureSettings'] = {
		donorsPageEnabled: true,
		donorsLeaderboardUnlimited: false,
		donorsLeaderboardLimit: 50,
		broadcastViewAll: false,
		broadcastCreateAll: true,
		broadcastCoverUploads: true,
		offlineWarmAll: false,
		timecodeSubmissionsEnabled: false,
		timecodeSubmissionsAccessMode: 'all',
		hideChapterNavButtons: false
	};
</script>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastsHeader.svelte"
	provenance="real"
	note="w27 admin-broadcasts: AdminBroadcastsHeader (обновить статусы, материалы, новая) + AdminBroadcastsStats. demo-props: stats 12/2/4/6, 412 зрителей и 1240 просмотров; данные mock, форма sync не отправляется."
>
	<StateCell state="шапка · действия и счётчики" provenance="real">
		<div class="w-[1100px] max-w-full space-y-4">
			<AdminBroadcastsHeader />
			<AdminBroadcastsStats stats={demoStats} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastsToolbar.svelte"
	provenance="real"
	note="w27 admin-broadcasts: поиск (GET role=search), сброс и статус-табы со счётчиками всего результата. demo-props: stats mock, обработчики no-op; состояние поиска и фильтра показано как есть."
>
	<div class="ub-state-grid">
		<StateCell state="поиск · все фильтры" provenance="real">
			<div class="w-[1100px] max-w-full space-y-3">
				<AdminBroadcastsToolbar stats={demoStats} onSearch={noop} onClear={noop} onFilter={noop} />
			</div>
		</StateCell>
		<StateCell state="поиск «тихий ветер» · фильтр «Запланированные»" provenance="real">
			<div class="w-[1100px] max-w-full space-y-3">
				<AdminBroadcastsToolbar
					searchQuery="тихий ветер"
					activeFilter="scheduled"
					stats={demoStats}
					onSearch={noop}
					onClear={noop}
					onFilter={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastsListCard.svelte"
	provenance="real"
	note="w27 admin-broadcasts: список из 4 реальных AdminBroadcastCard (live/scheduled/ended/published), статус-бейджи, прогресс, метрики, зрители, действия и пагинация. demo-props: 4 mock-строки, page=2 из 62, обработчики no-op."
>
	<div class="ub-state-grid">
		<StateCell state="список · live, scheduled, ended, published + пагинация" provenance="real">
			<div class="w-[1100px] max-w-full">
				<AdminBroadcastsListCard
					broadcasts={demoRows}
					searchQuery=""
					activeFilter="all"
					onEdit={noop}
					onDelete={noop}
				>
					{#snippet paginationBar()}
						<AdminBroadcastsPaginationBar pagination={demoPagination} onPageChange={noop} />
					{/snippet}
				</AdminBroadcastsListCard>
			</div>
		</StateCell>
		<StateCell state="пусто · поиск без результатов" provenance="real">
			<div class="w-[1100px] max-w-full">
				<AdminBroadcastsListCard
					broadcasts={[]}
					searchQuery="тихий ветер"
					activeFilter="all"
					onEdit={noop}
					onDelete={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="пусто · выбранный фильтр" provenance="real">
			<div class="w-[1100px] max-w-full">
				<AdminBroadcastsListCard
					broadcasts={[]}
					searchQuery=""
					activeFilter="ended"
					onEdit={noop}
					onDelete={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastEditorCard.svelte"
	provenance="real"
	note="w27 admin-broadcasts: редактор существующей трансляции — AdminBroadcastFormFields (название, расписание с TZ, глава, обложка, описание, свитчи) + AdminFormSaveBar. demo-props: scheduled-строка mock, library из board-фикстуры, onClose no-op; formError показан для состояния ошибки."
>
	<StateCell state="редактор · ошибка сохранения" provenance="real">
		<div class="w-[1100px] max-w-full">
			<AdminBroadcastEditorCard
				row={scheduledRow}
				library={demoLibrary}
				formError="Укажите корректное время начала"
				onClose={noop}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastCreateCard.svelte"
	provenance="real"
	note="w27 admin-broadcasts: страница создания — AdminBroadcastNewHeader, форма ?/createBroadcast, поля и BroadcastPlaylistEditor. demo-props: library из board-фикстуры, начальные значения формы, скрытые поля сериализуют пустую программу; ничего не отправляется."
>
	<StateCell state="создание · пустая программа, расписание по умолчанию" provenance="real">
		<div class="w-[1100px] max-w-full space-y-4">
			<AdminBroadcastNewHeader />
			<AdminBroadcastCreateCard library={demoLibrary} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastsAccessCard.svelte"
	provenance="real"
	note="w27 admin-broadcasts: доступ к трансляциям (viewAll/createAll/coverUploads), autosave-форма ?/saveAccess с AutosaveStatusPill. demo-props: featureSettings mock, карточка раскрыта через optional open=true."
>
	<StateCell state="доступ · раскрытые переключатели" provenance="real">
		<div class="w-[1100px] max-w-full">
			<AdminBroadcastsAccessCard settings={demoFeatureSettings} open={true} />
		</div>
	</StateCell>
</Specimen>
