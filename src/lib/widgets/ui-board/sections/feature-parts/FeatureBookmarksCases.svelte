<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import type { EnrichedBookmark, EnrichedHistoryEntry } from '$lib/features/client';
	import type {
		OfflineChapter,
		OfflineChapterAudioVersion,
		OfflineVolume
	} from '$lib/features/offline-db';
	import {
		BookmarkEditorRangePanel,
		BookmarkItemCard,
		BookmarksFilterBar,
		ClipPlayerCard,
		ClipWaveform,
		DEFAULT_BOOKMARK_FILTERS,
		HistoryEntryCard,
		type BookmarkFilters,
		type EditorRange
	} from '$lib/features/bookmarks/ui/bookmark-parts';

	const noop = () => {};

	const DEMO_CHAPTER: OfflineChapter = {
		id: 'bookmarks-demo-ch-12',
		volumeId: 'bookmarks-demo-vol-2',
		chapterNumber: 12,
		title: 'Глава 12. Северное сияние',
		audioUrl: '/demo/bookmarks-ch12.mp3',
		durationSeconds: 1840,
		likesCount: 3
	};

	const DEMO_VOLUME: OfflineVolume = {
		id: 'bookmarks-demo-vol-2',
		bookId: 'bookmarks-demo-book',
		volumeNumber: 2,
		sortOrder: 2,
		title: 'Том II. Ледяные тропы',
		coverUrl: '/img/mushoku_tensei.webp',
		blurhash: null,
		likesCount: 12
	};

	const DEMO_BOOK = {
		id: 'bookmarks-demo-book',
		title: 'Сказки Северного леса',
		coverUrl: '/img/mushoku_tensei.webp',
		blurhash: null,
		status: 'ongoing'
	};

	const DEMO_VERSION: OfflineChapterAudioVersion = {
		id: 'bookmarks-demo-version',
		chapterId: DEMO_CHAPTER.id,
		versionId: 'alt',
		title: 'Альтернативная озвучка',
		audioUrl: '/demo/bookmarks-ch12-alt.mp3',
		durationSeconds: 1840,
		chapterStart: 0,
		chapterEnd: 1840
	};

	// Demo props: fixed fixtures only, no route/Dexie data.
	const DEMO_BOOKMARK_CLIP: EnrichedBookmark = {
		id: 'bookmarks-demo-bm-1',
		chapterId: DEMO_CHAPTER.id,
		versionId: 'alt',
		timestampSeconds: 75,
		endTimestampSeconds: 135,
		note: '«Тишина здесь звенит, как стекло».',
		createdAt: new Date(2026, 11, 20, 18, 30).getTime(),
		hasMultipleVersions: true,
		chapter: DEMO_CHAPTER,
		volume: DEMO_VOLUME,
		book: DEMO_BOOK,
		version: DEMO_VERSION
	};

	const DEMO_BOOKMARK_BROADCAST: EnrichedBookmark = {
		id: 'bookmarks-demo-bm-2',
		chapterId: DEMO_CHAPTER.id,
		broadcastId: 'bookmarks-demo-bc',
		broadcastLive: false,
		broadcastTitle: 'Новогодний эфир',
		broadcastBookTitle: 'Сказки Северного леса',
		broadcastVolumeTitle: 'Том II. Ледяные тропы',
		broadcastCoverUrl: '/img/mushoku_tensei.webp',
		broadcastHref: '/broadcasts/bookmarks-demo',
		timestampSeconds: 3600,
		endTimestampSeconds: null,
		versionId: 'default',
		note: '',
		createdAt: new Date(2026, 11, 18, 20, 0).getTime(),
		hasMultipleVersions: false,
		chapter: DEMO_CHAPTER,
		volume: DEMO_VOLUME,
		book: DEMO_BOOK
	};

	const DEMO_HISTORY_IN_PROGRESS: EnrichedHistoryEntry = {
		id: 'bookmarks-demo-h-1',
		chapterId: DEMO_CHAPTER.id,
		versionId: 'alt',
		startedAt: new Date(2026, 11, 23, 19, 0).getTime(),
		endedAt: new Date(2026, 11, 23, 19, 42).getTime(),
		startPositionSeconds: 0,
		endPositionSeconds: 736,
		listenedSeconds: 2520,
		isCompleted: false,
		hasMultipleVersions: true,
		chapter: DEMO_CHAPTER,
		volume: DEMO_VOLUME,
		book: DEMO_BOOK,
		version: DEMO_VERSION
	};

	const DEMO_HISTORY_COMPLETED: EnrichedHistoryEntry = {
		...DEMO_HISTORY_IN_PROGRESS,
		id: 'bookmarks-demo-h-2',
		versionId: 'default',
		version: undefined,
		endedAt: new Date(2026, 11, 22, 21, 5).getTime(),
		endPositionSeconds: 1840,
		listenedSeconds: 0,
		isCompleted: true,
		hasMultipleVersions: true
	};

	const DEMO_BOOK_OPTIONS = [
		{ id: DEMO_BOOK.id, title: DEMO_BOOK.title },
		{ id: 'bookmarks-demo-book-2', title: 'Хроники Туманного берега' }
	];

	const DEMO_BARS = Array.from(
		{ length: 44 },
		(_, index) => 0.25 + 0.65 * Math.abs(Math.sin(index * 0.7))
	);

	let filtersDefault = $state<BookmarkFilters>({ ...DEFAULT_BOOKMARK_FILTERS });
	let filtersActive = $state<BookmarkFilters>({
		...DEFAULT_BOOKMARK_FILTERS,
		query: 'север',
		bookId: DEMO_BOOK.id,
		kind: 'clips',
		sort: 'chapter'
	});

	let rangeMark = $state<EditorRange>({ startSeconds: 30, hasEnd: false, endSeconds: 60 });
	let rangeClip = $state<EditorRange>({ startSeconds: 60, hasEnd: true, endSeconds: 150 });
	let previewTime = $state(60);
</script>

<Specimen
	file="src/lib/features/bookmarks/ui/bookmark-parts/BookmarksFilterBar.svelte"
	provenance="real"
	note="w30 bookmarks: фильтры поиска/книги/типа/сортировки + счётчик и сброс; demo-props — mock (6 из 12, опции книг), onReset сбрасывает локальный state доски"
>
	<div class="ub-state-grid">
		<StateCell state="default · все закладки" provenance="real">
			<div class="w-[860px] max-w-full">
				<BookmarksFilterBar
					bind:filters={filtersDefault}
					bookOptions={DEMO_BOOK_OPTIONS}
					found={6}
					total={12}
					onReset={() => (filtersDefault = { ...DEFAULT_BOOKMARK_FILTERS })}
				/>
			</div>
		</StateCell>
		<StateCell state="active · поиск + книга + фрагменты + сортировка" provenance="real">
			<div class="w-[860px] max-w-full">
				<BookmarksFilterBar
					bind:filters={filtersActive}
					bookOptions={DEMO_BOOK_OPTIONS}
					found={1}
					total={12}
					onReset={() => (filtersActive = { ...DEFAULT_BOOKMARK_FILTERS })}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/bookmarks/ui/bookmark-parts/BookmarkItemCard.svelte"
	provenance="real"
	note="w30 bookmarks: карточка закладки — бейджи интервала/типа/даты/версии/ссылки, заметка и действия; demo-props — mock (глава/том/книга/версия), обработчики no-op"
>
	<div class="ub-state-grid">
		<StateCell state="clip · заметка + публичная ссылка" provenance="real">
			<div class="max-w-3xl">
				<BookmarkItemCard
					item={DEMO_BOOKMARK_CLIP}
					href="#bookmarks-demo"
					shared={{ id: 'clip-demo-1', isPublic: true }}
					copied={false}
					sharing={false}
					onPlay={noop}
					onShare={noop}
					onToggleVisibility={noop}
					onEdit={noop}
					onDelete={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="broadcast · без ссылки на фрагмент" provenance="real">
			<div class="max-w-3xl">
				<BookmarkItemCard
					item={DEMO_BOOKMARK_BROADCAST}
					href="#bookmarks-demo"
					shared={null}
					copied={false}
					sharing={false}
					onPlay={noop}
					onShare={noop}
					onToggleVisibility={noop}
					onEdit={noop}
					onDelete={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="clip · ссылка скрыта, идёт копирование" provenance="real">
			<div class="max-w-3xl">
				<BookmarkItemCard
					item={DEMO_BOOKMARK_CLIP}
					href="#bookmarks-demo"
					shared={{ id: 'clip-demo-1', isPublic: false }}
					copied={false}
					sharing={true}
					onPlay={noop}
					onShare={noop}
					onToggleVisibility={noop}
					onEdit={noop}
					onDelete={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/bookmarks/ui/bookmark-parts/HistoryEntryCard.svelte"
	provenance="real"
	note="w30 history: строка истории с прогрессом, временем сеанса, дельтой прослушивания и кнопкой продолжения; demo-props — mock (40% и 100% сеансы), onResume no-op"
>
	<div class="ub-state-grid">
		<StateCell state="in progress · 40%" provenance="real">
			<div class="max-w-3xl">
				<HistoryEntryCard item={DEMO_HISTORY_IN_PROGRESS} href="#bookmarks-demo" onResume={noop} />
			</div>
		</StateCell>
		<StateCell state="completed · прослушано" provenance="real">
			<div class="max-w-3xl">
				<HistoryEntryCard item={DEMO_HISTORY_COMPLETED} href="#bookmarks-demo" onResume={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/bookmarks/ui/bookmark-parts/ClipWaveform.svelte"
	provenance="real"
	note="w30 clip: интерактивный waveform-слайдер фрагмента (клик/драг/клавиши, превью-подсказка таймкода); demo-props — mock (44 бара, 0% и 55%), onSeek no-op"
>
	<div class="ub-state-grid">
		<StateCell state="start · 0%" provenance="real">
			<div class="w-[560px] max-w-full">
				<ClipWaveform
					bars={DEMO_BARS}
					percent={0}
					elapsed={0}
					startSeconds={30}
					duration={60}
					onSeek={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="progress · 55%" provenance="real">
			<div class="w-[560px] max-w-full">
				<ClipWaveform
					bars={DEMO_BARS}
					percent={55}
					elapsed={33}
					startSeconds={30}
					duration={60}
					onSeek={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/bookmarks/ui/bookmark-parts/ClipPlayerCard.svelte"
	provenance="real"
	note="w30 clip: проигрыватель фрагмента — пауза, воспроизведение, загрузка, ошибка загрузки; demo-props — mock (бары/таймкоды), обработчики no-op"
>
	<div class="ub-state-grid">
		<StateCell state="paused" provenance="real">
			<div class="w-[620px] max-w-full">
				<ClipPlayerCard
					startSeconds={30}
					duration={60}
					bars={DEMO_BARS}
					percent={35}
					elapsed={21}
					isPlaying={false}
					isLoading={false}
					loadError=""
					onTogglePlay={noop}
					onSeek={noop}
					onReplay={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="playing" provenance="real">
			<div class="w-[620px] max-w-full">
				<ClipPlayerCard
					startSeconds={30}
					duration={60}
					bars={DEMO_BARS}
					percent={55}
					elapsed={33}
					isPlaying={true}
					isLoading={false}
					loadError=""
					onTogglePlay={noop}
					onSeek={noop}
					onReplay={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="loading" provenance="real">
			<div class="w-[620px] max-w-full">
				<ClipPlayerCard
					startSeconds={30}
					duration={60}
					bars={DEMO_BARS}
					percent={55}
					elapsed={33}
					isPlaying={false}
					isLoading={true}
					loadError=""
					onTogglePlay={noop}
					onSeek={noop}
					onReplay={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="error · аудио не загрузилось" provenance="real">
			<div class="w-[620px] max-w-full">
				<ClipPlayerCard
					startSeconds={30}
					duration={60}
					bars={DEMO_BARS}
					percent={0}
					elapsed={0}
					isPlaying={false}
					isLoading={false}
					loadError="Не удалось загрузить аудиофрагмент. Попробуйте ещё раз."
					onTogglePlay={noop}
					onSeek={noop}
					onReplay={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/bookmarks/ui/bookmark-parts/BookmarkEditorRangePanel.svelte"
	provenance="real"
	note="w30 editor: таймлайн-редактор диапазона закладки — метка и фрагмент, ручки/клавиатура, TimecodeInput, Switch и превью; demo-props — mock (глава 10 минут), onTogglePreview no-op"
>
	<div class="ub-state-grid">
		<StateCell state="point · метка на таймлайне" provenance="real">
			<div class="w-[560px] max-w-full">
				<BookmarkEditorRangePanel
					bind:range={rangeMark}
					bind:previewTime
					maxDuration={600}
					isPreviewPlaying={false}
					canPreview={true}
					onTogglePreview={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="clip · интервал 60–150 c" provenance="real">
			<div class="w-[560px] max-w-full">
				<BookmarkEditorRangePanel
					bind:range={rangeClip}
					bind:previewTime
					maxDuration={600}
					isPreviewPlaying={false}
					canPreview={true}
					onTogglePreview={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>
