<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import {
		ContentBookStrip,
		ContentChaptersTab,
		ContentIllustrationsTab,
		ContentPageHeader,
		ContentSearchResults,
		type ContentSearchData
	} from '$lib/features/admin/ui/content/page-parts';
	import type {
		AdminArchiveTrack,
		AdminBook,
		AdminChapter,
		AdminChapterOption,
		AdminIllustration,
		AdminVolume
	} from '$lib/features/admin/ui/content/types';

	const noop = () => {};

	// Demo props only: the components are real, the fixtures below replace page data.
	const BOOK_ONE: AdminBook = {
		id: 'w23-content-book-1',
		title: 'Тени над Невой',
		description: null,
		coverUrl: null,
		coverWidth: null,
		coverHeight: null,
		blurhash: null,
		themeColor: '6d28d9',
		homeImageUrl: null,
		homeVideoUrl: null,
		homeImagePortraitX: 50,
		homeImagePortraitY: 50,
		homeImageLandscapeX: 50,
		homeImageLandscapeY: 50,
		homeVideoPortraitX: 50,
		homeVideoPortraitY: 50,
		homeVideoLandscapeX: 50,
		homeVideoLandscapeY: 50,
		sortOrder: 1,
		status: 'ongoing',
		createdAt: null,
		updatedAt: null,
		volumeCount: 3
	};
	const BOOK_TWO: AdminBook = {
		...BOOK_ONE,
		id: 'w23-content-book-2',
		title: 'Холодный рассвет',
		themeColor: null,
		homeImageUrl: '/logo.webp',
		sortOrder: 2,
		status: 'completed',
		volumeCount: 1
	};
	const BOOKS: AdminBook[] = [BOOK_ONE, BOOK_TWO];

	const VOLUME_ONE: AdminVolume = {
		id: 'w23-content-volume-1',
		bookId: BOOK_ONE.id,
		bookTitle: BOOK_ONE.title,
		volumeNumber: 1,
		sortOrder: 1,
		displayLabel: null,
		badgeLabel: null,
		title: 'Первый снег',
		description: null,
		coverUrl: null,
		coverWidth: null,
		coverHeight: null,
		blurhash: null,
		status: 'completed',
		published: true,
		createdAt: null,
		updatedAt: null,
		chapterCount: 2,
		illustrationCount: 2,
		archiveCount: 1
	};
	const EMPTY_VOLUME: AdminVolume = {
		...VOLUME_ONE,
		chapterCount: 0,
		illustrationCount: 0,
		archiveCount: 0,
		status: 'ongoing',
		published: false
	};

	const CHAPTER_ONE: AdminChapter = {
		id: 'w23-content-chapter-1',
		volumeId: VOLUME_ONE.id,
		chapterNumber: 1,
		parentChapterId: null,
		partOrder: null,
		title: 'Глава 1. Первый снег',
		audioUrl: '/demo/audio/w23-chapter-1.mp3',
		audioSizeBytes: null,
		durationSeconds: 1865,
		telegramPostUrl: 'https://t.me/hedgehog_inc/1',
		published: true,
		createdAt: null,
		updatedAt: null
	};
	const CHAPTER_TWO: AdminChapter = {
		...CHAPTER_ONE,
		id: 'w23-content-chapter-2',
		chapterNumber: 2,
		title: 'Глава 2. Старый мост',
		audioUrl: '/demo/audio/w23-chapter-2.mp3',
		durationSeconds: 1420,
		telegramPostUrl: null
	};
	const CHAPTERS: AdminChapter[] = [CHAPTER_ONE, CHAPTER_TWO];
	const CHAPTER_OPTIONS: AdminChapterOption[] = CHAPTERS.map((chapter) => ({
		id: chapter.id,
		chapterNumber: chapter.chapterNumber,
		title: chapter.title,
		durationSeconds: chapter.durationSeconds,
		parentChapterId: chapter.parentChapterId,
		audioUrl: chapter.audioUrl
	}));

	const TRACK_ONE: AdminArchiveTrack = {
		id: 'w23-content-track-1',
		chapterId: CHAPTER_ONE.id,
		versionId: 'anna',
		title: 'Глава 1. Первый снег — Анна',
		audioUrl: '/demo/audio/w23-track-1.mp3',
		audioSizeBytes: null,
		durationSeconds: 1900,
		telegramPostUrl: null,
		chapterStart: 0,
		chapterEnd: 1900,
		createdAt: null,
		chapterNumber: CHAPTER_ONE.chapterNumber,
		chapterTitle: CHAPTER_ONE.title,
		chapterAudioUrl: CHAPTER_ONE.audioUrl
	};
	const TRACKS_BY_CHAPTER: Record<string, AdminArchiveTrack[]> = {
		[CHAPTER_ONE.id]: [TRACK_ONE]
	};

	const ILLUSTRATION_ONE: AdminIllustration = {
		id: 'w23-content-illustration-1',
		volumeId: VOLUME_ONE.id,
		imageUrl: '/logo.webp',
		blurhash: null,
		caption: 'Обложка главы',
		sortOrder: 1,
		createdAt: null,
		updatedAt: null
	};
	const ILLUSTRATION_TWO: AdminIllustration = {
		...ILLUSTRATION_ONE,
		id: 'w23-content-illustration-2',
		caption: null,
		sortOrder: 2
	};
	const ILLUSTRATIONS: AdminIllustration[] = [ILLUSTRATION_ONE, ILLUSTRATION_TWO];
	const ILLUSTRATION_TIMINGS = [
		{ chapterId: CHAPTER_ONE.id, illustrationId: ILLUSTRATION_ONE.id, showAtSeconds: 125 }
	];

	const SEARCH: ContentSearchData = {
		q: 'нева',
		books: [
			{
				id: BOOK_ONE.id,
				title: BOOK_ONE.title,
				coverUrl: null,
				blurhash: null,
				status: BOOK_ONE.status
			}
		],
		volumes: [
			{
				id: VOLUME_ONE.id,
				title: VOLUME_ONE.title,
				volumeNumber: 1,
				bookId: BOOK_ONE.id,
				bookTitle: BOOK_ONE.title
			}
		],
		chapters: [
			{
				id: CHAPTER_ONE.id,
				title: CHAPTER_ONE.title,
				chapterNumber: CHAPTER_ONE.chapterNumber,
				durationSeconds: CHAPTER_ONE.durationSeconds,
				bookId: BOOK_ONE.id,
				bookTitle: BOOK_ONE.title,
				volumeId: VOLUME_ONE.id,
				volumeTitle: VOLUME_ONE.title,
				volumeNumber: 1
			}
		],
		tracks: [
			{
				id: TRACK_ONE.id,
				title: TRACK_ONE.title,
				versionId: TRACK_ONE.versionId,
				durationSeconds: TRACK_ONE.durationSeconds,
				chapterId: CHAPTER_ONE.id,
				chapterTitle: CHAPTER_ONE.title,
				chapterNumber: CHAPTER_ONE.chapterNumber,
				bookId: BOOK_ONE.id,
				bookTitle: BOOK_ONE.title,
				volumeId: VOLUME_ONE.id,
				volumeTitle: VOLUME_ONE.title,
				volumeNumber: 1
			}
		],
		illustrations: [
			{
				id: ILLUSTRATION_ONE.id,
				caption: ILLUSTRATION_ONE.caption,
				imageUrl: ILLUSTRATION_ONE.imageUrl,
				blurhash: null,
				sortOrder: ILLUSTRATION_ONE.sortOrder,
				bookId: BOOK_ONE.id,
				bookTitle: BOOK_ONE.title,
				volumeId: VOLUME_ONE.id,
				volumeTitle: VOLUME_ONE.title,
				volumeNumber: 1
			}
		],
		total: 5
	};
	const EMPTY_SEARCH: ContentSearchData = {
		q: 'тишина',
		books: [],
		volumes: [],
		chapters: [],
		tracks: [],
		illustrations: [],
		total: 0
	};
</script>

<Specimen
	file="src/lib/features/admin/ui/content/page-parts/ContentPageHeader.svelte"
	provenance="real"
	note="w23 admin-content-page: шапка страницы контента вынесена из AdminContentPage. demo-props: bookCount=2 и onNewBook no-op (mock данные)."
>
	<StateCell state="header · 2 книги" provenance="real">
		<div class="w-[900px] max-w-full">
			<ContentPageHeader bookCount={2} onNewBook={noop} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/page-parts/ContentSearchResults.svelte"
	provenance="real"
	note="w23 admin-content-page: результаты поиска по 5 видам сущностей (ContentSearchHitRow). demo-props: фикстуры ContentSearchData, callbacks no-op."
>
	<div class="ub-state-grid">
		<StateCell state="поиск · 5 совпадений" provenance="real">
			<div class="w-[900px] max-w-full">
				<ContentSearchResults
					search={SEARCH}
					onClear={noop}
					onOpenBook={noop}
					onOpenVolume={noop}
					onOpenChapter={noop}
					onOpenIllustration={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="поиск · пусто" provenance="real">
			<div class="w-[900px] max-w-full">
				<ContentSearchResults
					search={EMPTY_SEARCH}
					onClear={noop}
					onOpenBook={noop}
					onOpenVolume={noop}
					onOpenChapter={noop}
					onOpenIllustration={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/page-parts/ContentBookStrip.svelte"
	provenance="real"
	note="w23 admin-content-page: горизонтальный список книг (ContentBookCard), выбор/перетаскивание/удаление. demo-props: две фикстуры AdminBook, выбран первый, callbacks no-op (mock данные)."
>
	<StateCell state="книги · выбрана первая · drag-and-drop" provenance="real">
		<div class="w-[900px] max-w-full">
			<ContentBookStrip
				books={BOOKS}
				selectedBookId={BOOK_ONE.id}
				onSelect={noop}
				onEdit={noop}
				onOpenCover={noop}
				onNew={noop}
				onBookDeleted={noop}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/page-parts/ContentChaptersTab.svelte"
	provenance="real"
	note="w23 admin-content-page: вкладка глав — сортировка, таблица (ContentChapterRow), pager и пустое состояние. demo-props: 2 главы, 1 архив-трек, callbacks no-op."
>
	<div class="ub-state-grid">
		<StateCell state="главы · 2 строки · сортировка и pager" provenance="real">
			<div class="w-[960px] max-w-full">
				<ContentChaptersTab
					volume={VOLUME_ONE}
					book={BOOK_ONE}
					chapters={CHAPTERS}
					tracksByChapter={TRACKS_BY_CHAPTER}
					totalDuration={3285}
					sort="number"
					direction="asc"
					pagination={{ page: 1, pageSize: 50, total: 2 }}
					onSortChange={noop}
					onToggleDirection={noop}
					onPageChange={noop}
					onAdd={noop}
					onImport={noop}
					onEdit={noop}
					onPlay={noop}
					onChapterDeleted={noop}
					onError={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="главы · пусто" provenance="real">
			<div class="w-[960px] max-w-full">
				<ContentChaptersTab
					volume={EMPTY_VOLUME}
					book={BOOK_ONE}
					chapters={[]}
					tracksByChapter={{}}
					totalDuration={0}
					sort="number"
					direction="asc"
					pagination={{ page: 1, pageSize: 50, total: 0 }}
					onSortChange={noop}
					onToggleDirection={noop}
					onPageChange={noop}
					onAdd={noop}
					onImport={noop}
					onEdit={noop}
					onPlay={noop}
					onChapterDeleted={noop}
					onError={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/content/page-parts/ContentIllustrationsTab.svelte"
	provenance="real"
	note="w23 admin-content-page: вкладка иллюстраций — галерея (ContentIllustrationCard), таймлайн, drag/drop и пустое состояние. demo-props: 2 иллюстрации (одна с таймингом), фикстуры глав, callbacks no-op."
>
	<div class="ub-state-grid">
		<StateCell state="иллюстрации · галерея · 1 timed + 1 manual" provenance="real">
			<div class="w-[960px] max-w-full">
				<ContentIllustrationsTab
					volume={VOLUME_ONE}
					bookId={BOOK_ONE.id}
					illustrations={ILLUSTRATIONS}
					chapterIllustrationTimings={ILLUSTRATION_TIMINGS}
					chapterOptions={CHAPTER_OPTIONS}
					audioVersions={[]}
					allVolumeTracks={[]}
					chapterMoments={[]}
					pagination={{ page: 1, pageSize: 50, total: 2 }}
					onPageChange={noop}
					onEdit={noop}
					onDeleted={noop}
					onOpenMedia={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="иллюстрации · пусто" provenance="real">
			<div class="w-[960px] max-w-full">
				<ContentIllustrationsTab
					volume={EMPTY_VOLUME}
					bookId={BOOK_ONE.id}
					illustrations={[]}
					chapterIllustrationTimings={[]}
					chapterOptions={CHAPTER_OPTIONS}
					audioVersions={[]}
					allVolumeTracks={[]}
					chapterMoments={[]}
					pagination={{ page: 1, pageSize: 50, total: 0 }}
					onPageChange={noop}
					onEdit={noop}
					onDeleted={noop}
					onOpenMedia={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>
