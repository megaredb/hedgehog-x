<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import {
		BookmarksEmptyState,
		BookmarksList,
		BookmarksNoMatches,
		BookmarksToolbar,
		IllustrationGroup,
		IllustrationSpoilerToggle,
		IllustrationsEmptyState,
		IllustrationsLoadingState,
		buildIllustrationGroups,
		type BookmarkClipState,
		type IllustrationTiming
	} from '$lib/features/volume/ui/tab-parts';
	import type {
		OfflineBookmark,
		OfflineChapter,
		OfflineIllustration,
		OfflineVolume
	} from '$lib/features/offline-db';

	const noop = () => {};

	// Demo props: the board replaces route data with fixed fixtures only.
	const DEMO_VOLUME: OfflineVolume = {
		id: 'volume-tabs-demo-volume',
		bookId: 'volume-tabs-demo-book',
		volumeNumber: 2,
		title: 'Том 2. Холодный рассвет',
		coverUrl: '/img/mushoku_tensei.webp',
		blurhash: null,
		likesCount: 12
	};

	const DEMO_CHAPTERS: OfflineChapter[] = [
		{
			id: 'volume-tabs-demo-ch-1',
			volumeId: DEMO_VOLUME.id,
			chapterNumber: 1,
			title: 'Глава 1. Первый снег',
			audioUrl: '/demo/audio/volume-tabs-ch-1.mp3',
			durationSeconds: 1200,
			likesCount: 3
		},
		{
			id: 'volume-tabs-demo-ch-2',
			volumeId: DEMO_VOLUME.id,
			chapterNumber: 2,
			title: 'Тишина на станции',
			audioUrl: '/demo/audio/volume-tabs-ch-2.mp3',
			durationSeconds: 1340,
			likesCount: 1
		}
	];

	const DEMO_BOOKMARKS: OfflineBookmark[] = [
		{
			id: 'volume-tabs-demo-bm-1',
			chapterId: 'volume-tabs-demo-ch-1',
			versionId: 'v2',
			timestampSeconds: 125,
			endTimestampSeconds: 190,
			note: 'Любимая цитата: «Снег шёл третьи сутки»',
			createdAt: Date.UTC(2026, 11, 23, 9, 30)
		},
		{
			id: 'volume-tabs-demo-bm-2',
			chapterId: 'volume-tabs-demo-ch-2',
			timestampSeconds: 540,
			endTimestampSeconds: null,
			note: '',
			createdAt: Date.UTC(2026, 11, 22, 18, 0)
		},
		{
			id: 'volume-tabs-demo-bm-3',
			chapterId: 'volume-tabs-demo-missing-chapter',
			timestampSeconds: 30,
			endTimestampSeconds: null,
			note: 'Заметка без привязки к главе',
			createdAt: Date.UTC(2026, 11, 21, 12, 0)
		}
	];

	const DEMO_CLIP_STATES: Record<string, BookmarkClipState> = {
		'volume-tabs-demo-bm-1': {
			shared: { id: 'volume-tabs-demo-clip-1', isPublic: true },
			copied: false,
			sharing: false
		},
		'volume-tabs-demo-bm-2': {
			shared: { id: 'volume-tabs-demo-clip-2', isPublic: false },
			copied: false,
			sharing: false
		}
	};

	const COPIED_CLIP_STATE: BookmarkClipState = {
		shared: { id: 'volume-tabs-demo-clip-1', isPublic: true },
		copied: true,
		sharing: false
	};

	const SHARING_CLIP_STATE: BookmarkClipState = {
		shared: { id: 'volume-tabs-demo-clip-1', isPublic: true },
		copied: false,
		sharing: true
	};

	function clipStateFor(bookmark: OfflineBookmark): BookmarkClipState {
		return DEMO_CLIP_STATES[bookmark.id] ?? { shared: null, copied: false, sharing: false };
	}

	const DEMO_ILLUSTRATIONS: OfflineIllustration[] = [
		{
			id: 'volume-tabs-demo-ill-1',
			volumeId: DEMO_VOLUME.id,
			imageUrl: '/img/mushoku_tensei.webp',
			blurhash: null,
			caption: 'Первый снег над станцией',
			sortOrder: 0
		},
		{
			id: 'volume-tabs-demo-ill-2',
			volumeId: DEMO_VOLUME.id,
			imageUrl: '/img/overlord.webp',
			blurhash: null,
			caption: 'Огни в тумане',
			sortOrder: 1
		},
		{
			id: 'volume-tabs-demo-ill-volume',
			volumeId: DEMO_VOLUME.id,
			imageUrl: '/img/mushoku_tensei.webp',
			blurhash: null,
			caption: 'Арт тома без привязки к главе',
			sortOrder: 2
		}
	];

	const DEMO_TIMINGS: IllustrationTiming[] = [
		{
			chapterId: 'volume-tabs-demo-ch-1',
			illustrationId: 'volume-tabs-demo-ill-1',
			showAtSeconds: 30,
			title: 'Письмо из дома'
		},
		{
			chapterId: 'volume-tabs-demo-ch-1',
			illustrationId: 'volume-tabs-demo-ill-1',
			showAtSeconds: 120,
			title: 'Снег за окном'
		},
		{
			chapterId: 'volume-tabs-demo-ch-2',
			illustrationId: 'volume-tabs-demo-ill-2',
			showAtSeconds: 90,
			title: 'Туман на перроне'
		}
	];

	const DEMO_PROGRESS = new Map([
		['volume-tabs-demo-ch-1', { progressSeconds: 35, isCompleted: false }]
	]);

	const DEMO_GROUPS = buildIllustrationGroups({
		illustrations: DEMO_ILLUSTRATIONS,
		chapters: DEMO_CHAPTERS,
		timings: DEMO_TIMINGS,
		progressByChapterId: DEMO_PROGRESS,
		showAll: false,
		revealedIds: new Set()
	});

	const DEMO_GROUPS_SHOW_ALL = buildIllustrationGroups({
		illustrations: DEMO_ILLUSTRATIONS,
		chapters: DEMO_CHAPTERS,
		timings: DEMO_TIMINGS,
		progressByChapterId: DEMO_PROGRESS,
		showAll: true,
		revealedIds: new Set()
	});
</script>

<Specimen
	file="src/lib/features/volume/ui/tab-parts/BookmarksList.svelte"
	provenance="real"
	note="w20 volume-tabs: BookmarksList → BookmarkRow → BookmarkRowActions; демо-props: 3 закладки (заметка, версия, public/hidden ссылка), обработчики no-op"
>
	<div class="ub-state-grid">
		<StateCell state="список · заметка / версия / public + hidden ссылка" provenance="real">
			<div class="w-[720px] max-w-full overflow-hidden rounded-2xl border border-border/60 bg-card">
				<BookmarksList
					bookmarks={DEMO_BOOKMARKS}
					chapters={DEMO_CHAPTERS}
					volume={DEMO_VOLUME}
					hasMultipleVersions={true}
					clipState={clipStateFor}
					onPlay={noop}
					onShare={noop}
					onToggleVisibility={noop}
					onEdit={noop}
					onDelete={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="share · copied" provenance="real">
			<div class="w-[720px] max-w-full overflow-hidden rounded-2xl border border-border/60 bg-card">
				<BookmarksList
					bookmarks={DEMO_BOOKMARKS.slice(0, 1)}
					chapters={DEMO_CHAPTERS}
					volume={DEMO_VOLUME}
					hasMultipleVersions={true}
					clipState={() => COPIED_CLIP_STATE}
					onPlay={noop}
					onShare={noop}
					onToggleVisibility={noop}
					onEdit={noop}
					onDelete={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="share · sharing" provenance="real">
			<div class="w-[720px] max-w-full overflow-hidden rounded-2xl border border-border/60 bg-card">
				<BookmarksList
					bookmarks={DEMO_BOOKMARKS.slice(0, 1)}
					chapters={DEMO_CHAPTERS}
					volume={DEMO_VOLUME}
					hasMultipleVersions={true}
					clipState={() => SHARING_CLIP_STATE}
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
	file="src/lib/features/volume/ui/tab-parts/BookmarksToolbar.svelte"
	provenance="real"
	note="w20 volume-tabs: поиск и сортировка закладок (порог > 2 закладок — в контейнере); демо-props: query/sort заданы для витрины, ввод интерактивен локально"
>
	<div class="ub-state-grid">
		<StateCell state="по умолчанию · new" provenance="real">
			<div class="w-[620px] max-w-full">
				<BookmarksToolbar />
			</div>
		</StateCell>
		<StateCell state="поиск «снег» · сортировка по главам" provenance="real">
			<div class="w-[620px] max-w-full">
				<BookmarksToolbar query="снег" sort="chapter" />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/tab-parts/BookmarksEmptyState.svelte"
	provenance="real"
	note="w20 volume-tabs: BookmarksEmptyState (примитив Empty) и BookmarksNoMatches; demo-props не нужны — тексты из strings.volume / strings.common"
>
	<div class="ub-state-grid">
		<StateCell state="empty · закладок нет" provenance="real">
			<div class="w-[620px] max-w-full overflow-hidden rounded-2xl border border-border/60 bg-card">
				<BookmarksEmptyState />
			</div>
		</StateCell>
		<StateCell state="search · ничего не найдено" provenance="real">
			<div class="w-[620px] max-w-full overflow-hidden rounded-2xl border border-border/60 bg-card">
				<BookmarksNoMatches />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/tab-parts/IllustrationGroup.svelte"
	provenance="real"
	note="w20 volume-tabs: IllustrationGroup → IllustrationCard → IllustrationMomentsList; демо-props: 3 иллюстрации, тайминги и прогресс mock (глава 1 открыта, глава 2 — спойлер), кнопка «Предложить таймкод» и колбэки no-op"
>
	<div class="ub-state-grid">
		<StateCell state="глава 1 · открыто · глава 2 · спойлер · том" provenance="real">
			<div class="w-[720px] max-w-full">
				<IllustrationSpoilerToggle checked={false} onChange={noop} />
				<div class="space-y-8">
					{#each DEMO_GROUPS as group (group.key)}
						<IllustrationGroup
							{group}
							canSubmitTimecodes={true}
							canProposeTimecode={true}
							onOpen={noop}
							onProposeTimecode={noop}
						/>
					{/each}
				</div>
			</div>
		</StateCell>
		<StateCell state="showAll · все иллюстрации открыты" provenance="real">
			<div class="w-[720px] max-w-full">
				<IllustrationSpoilerToggle checked={true} onChange={noop} />
				<div class="space-y-8">
					{#each DEMO_GROUPS_SHOW_ALL as group (group.key)}
						<IllustrationGroup
							{group}
							canSubmitTimecodes={false}
							canProposeTimecode={false}
							onOpen={noop}
							onProposeTimecode={noop}
						/>
					{/each}
				</div>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/tab-parts/IllustrationsEmptyState.svelte"
	provenance="real"
	note="w20 volume-tabs: IllustrationsEmptyState (примитив Empty) и IllustrationsLoadingState (6 Skeleton); demo-props не требуются — статические состояния"
>
	<div class="ub-state-grid">
		<StateCell state="empty · иллюстраций нет" provenance="real">
			<div class="w-[620px] max-w-full">
				<IllustrationsEmptyState />
			</div>
		</StateCell>
		<StateCell state="loading · 6 skeleton" provenance="real">
			<div class="w-[620px] max-w-full">
				<IllustrationsLoadingState />
			</div>
		</StateCell>
	</div>
</Specimen>
