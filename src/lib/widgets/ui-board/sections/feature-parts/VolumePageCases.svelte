<script lang="ts">
	import * as Tabs from '$lib/shared/ui/tabs';
	import type { OfflineVolume } from '$lib/features/offline-db';
	import {
		BookVolumesGrid,
		BookVolumesHeader,
		BookVolumeHoverCard,
		BooksCatalogSection,
		type BookVolumesSort,
		type BookVolumesView,
		type BooksCatalogItem,
		type VolumeStats,
		type VolumeTab,
		type VolumeVersionOption
	} from '$lib/features/volume/ui/page-parts';
	import { VolumeDiscussionPanel } from '$lib/widgets/volume-discussion-panel';
	import { VolumePageNav } from '$lib/widgets/book-tabs';
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';

	// Demo props only: the components are real, the fixtures below replace page data.
	const VERSION_OPTIONS: VolumeVersionOption[] = [
		{ id: 'default', label: 'Новая версия', description: 'Текущая озвучка' },
		{ id: 'old', label: 'Старая версия', description: 'Первая озвучка тома' }
	];
	const SINGLE_VERSION = VERSION_OPTIONS.slice(0, 1);

	const DEMO_BOOK_TITLE = 'Тени над Невой';
	const DEMO_BOOK_ID = 'demo-book-w20';
	const DEMO_VOLUMES: OfflineVolume[] = [
		{
			id: 'demo-volume-1',
			bookId: DEMO_BOOK_ID,
			volumeNumber: 1,
			sortOrder: 1,
			title: 'Тени над Невой',
			description: 'Первый том цикла: город просыпается после долгой зимы.',
			coverUrl: '',
			blurhash: null,
			likesCount: 128,
			badgeLabel: 'Новинка',
			status: 'completed'
		},
		{
			id: 'demo-volume-2',
			bookId: DEMO_BOOK_ID,
			volumeNumber: 2,
			sortOrder: 2,
			title: 'Холодный рассвет',
			description: 'Продолжение истории о сторожах маяка.',
			coverUrl: '',
			blurhash: null,
			likesCount: 96,
			status: 'completed'
		},
		{
			id: 'demo-volume-3',
			bookId: DEMO_BOOK_ID,
			volumeNumber: 3,
			sortOrder: 3,
			title: 'Последний маяк',
			description: 'Третий том с новыми главами и иллюстрациями.',
			coverUrl: '',
			blurhash: null,
			likesCount: 74,
			status: 'ongoing'
		},
		{
			id: 'demo-volume-4',
			bookId: DEMO_BOOK_ID,
			volumeNumber: 4,
			sortOrder: 4,
			title: 'Ночные огни',
			description: null,
			coverUrl: '',
			blurhash: null,
			likesCount: 51,
			status: 'hatus'
		}
	];

	function demoStats(index: number): VolumeStats {
		return {
			chapterCount: 24 - index * 3,
			likesCount: 128 - index * 17,
			bookmarksCount: 7 + index,
			illustrationsCount: 6 + index,
			momentsCount: 14 + index,
			durationSeconds: 3600 * (7 + index),
			startYear: 2025
		};
	}

	const DEMO_VOLUME_STATS: Record<string, VolumeStats> = Object.fromEntries(
		DEMO_VOLUMES.map((volume, index) => [volume.id, demoStats(index)])
	);

	const DEMO_BOOKS: BooksCatalogItem[] = [
		{
			id: 'demo-book-w20-1',
			title: 'Тени над Невой',
			description: 'История о городе, маяке и людях, которые его охраняют.',
			coverUrl: null,
			blurhash: null,
			volumeCount: 4,
			chapterCount: 42
		},
		{
			id: 'demo-book-w20-2',
			title: 'Северный тракт',
			description: null,
			coverUrl: null,
			blurhash: null,
			volumeCount: 1,
			chapterCount: 11
		}
	];

	let navTab = $state<VolumeTab>('chapters');
	let navVersion = $state('default');
	let compactNavTab = $state<VolumeTab>('illustrations');
	let headerSort = $state<BookVolumesSort>('order');
	let headerView = $state<BookVolumesView>('grid');
</script>

<Specimen
	file="src/lib/widgets/book-tabs/VolumePageNav.svelte"
	provenance="real"
	note="w20 volume-pages: VolumePageNav → Tabs.List (4 триггера со счётчиками) + переключатель версий; demo-props (mock): 24 главы / 7 закладок, версии default+old; вкладки и версии живые"
>
	<div class="ub-state-grid">
		<StateCell state="вкладки · 24 главы / 7 закладок · 2 версии" provenance="real">
			<div class="w-[900px] max-w-full">
				<Tabs.Root bind:value={navTab} class="w-full">
					<VolumePageNav
						chaptersCount={24}
						bookmarksCount={7}
						versionOptions={VERSION_OPTIONS}
						bind:selectedVersionId={navVersion}
					/>
				</Tabs.Root>
			</div>
		</StateCell>
		<StateCell state="вкладки · 3 главы / без закладок · одна версия" provenance="real">
			<div class="w-[680px] max-w-full">
				<Tabs.Root bind:value={compactNavTab} class="w-full">
					<VolumePageNav
						chaptersCount={3}
						bookmarksCount={0}
						versionOptions={SINGLE_VERSION}
						selectedVersionId="default"
					/>
				</Tabs.Root>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/volume-discussion-panel/VolumeDiscussionPanel.svelte"
	provenance="real"
	note="w20 volume-pages: VolumeDiscussionPanel → заголовок со счётчиком + скролл-контейнер TelegramComments и stick-to-bottom; demo-props (mock): active и chapter=null — ветка без привязанной Telegram-главы, без сети"
>
	<div class="ub-state-grid">
		<StateCell state="обсуждение · active · без Telegram-главы" provenance="real">
			<div class="w-[720px] max-w-full">
				<VolumeDiscussionPanel active={true} chapter={null} />
			</div>
		</StateCell>
		<StateCell state="обсуждение · inactive" provenance="real">
			<div class="w-[720px] max-w-full">
				<VolumeDiscussionPanel active={false} chapter={null} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/page-parts/BookVolumesHeader.svelte"
	provenance="real"
	note="w20 volume-pages: BookVolumesHeader → заголовок книги + Select сортировки + toggle сетка/список; demo-props (mock): название книги, sort=order, view=grid; контролы живые"
>
	<StateCell state="шапка тома · сетка · по порядку" provenance="real">
		<div class="w-[720px] max-w-full">
			<BookVolumesHeader
				title={DEMO_BOOK_TITLE}
				bind:sortMode={headerSort}
				bind:viewMode={headerView}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/page-parts/BookVolumesGrid.svelte"
	provenance="real"
	note="w20 volume-pages: BookVolumesGrid → BookVolumeCard (grid/list) + hover-попап BookVolumeHoverCard; demo-props (mock): 4 тома без обложек, статистика томов; ниже подсказка напрямую с демо-placement"
>
	<div class="ub-state-grid">
		<StateCell state="сетка · 4 тома" provenance="real">
			<div class="w-[900px] max-w-full">
				<BookVolumesGrid
					volumes={DEMO_VOLUMES}
					bookId={DEMO_BOOK_ID}
					viewMode="grid"
					bookTitle={DEMO_BOOK_TITLE}
					volumeStats={DEMO_VOLUME_STATS}
				/>
			</div>
		</StateCell>
		<StateCell state="список · 2 тома" provenance="real">
			<div class="w-[720px] max-w-full">
				<BookVolumesGrid
					volumes={DEMO_VOLUMES.slice(0, 2)}
					bookId={DEMO_BOOK_ID}
					viewMode="list"
					bookTitle={DEMO_BOOK_TITLE}
					volumeStats={DEMO_VOLUME_STATS}
				/>
			</div>
		</StateCell>
		<StateCell state="подсказка тома · демо-placement" provenance="real">
			<div
				class="relative h-[360px] w-[380px] max-w-full overflow-hidden"
				style="transform: translateZ(0)"
			>
				<BookVolumeHoverCard
					volume={DEMO_VOLUMES[0]}
					stats={DEMO_VOLUME_STATS[DEMO_VOLUMES[0].id]}
					bookTitle={DEMO_BOOK_TITLE}
					placement={{ left: 8, top: 8, width: 360 }}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/page-parts/BooksCatalogSection.svelte"
	provenance="real"
	note="w20 volume-pages: BooksCatalogSection → заголовок каталога + Empty + AdSlot + BooksCatalogGrid; demo-props (mock): 2 книги без обложек, пустой каталог"
>
	<div class="ub-state-grid">
		<StateCell state="каталог · 2 книги" provenance="real">
			<div class="w-[960px] max-w-full">
				<BooksCatalogSection books={DEMO_BOOKS} />
			</div>
		</StateCell>
		<StateCell state="каталог · пусто" provenance="real">
			<div class="w-[720px] max-w-full">
				<BooksCatalogSection books={[]} />
			</div>
		</StateCell>
	</div>
</Specimen>
