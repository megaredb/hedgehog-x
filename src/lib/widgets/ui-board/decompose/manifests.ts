import type { DecomposeKind, DecomposeManifest } from './types';
import { isDecomposeKind, manifestKey } from './types';
import BookTabsLive from './previews/BookTabsLive.svelte';
import AdBannerLive from './previews/AdBannerLive.svelte';
import BookDetailsLive from './previews/BookDetailsLive.svelte';
import TabsRootPreview from './previews/parts/TabsRootPreview.svelte';
import TabsNavPreview from './previews/parts/TabsNavPreview.svelte';
import ChaptersPanelPreview from './previews/parts/ChaptersPanelPreview.svelte';
import BookmarksPanelPreview from './previews/parts/BookmarksPanelPreview.svelte';
import IllustrationsPanelPreview from './previews/parts/IllustrationsPanelPreview.svelte';
import CommentsPanelPreview from './previews/parts/CommentsPanelPreview.svelte';
import AdSlotStatePreview from './previews/parts/AdSlotStatePreview.svelte';
import AdFrameHeaderPreview from './previews/parts/AdFrameHeaderPreview.svelte';
import CustomBannerPreview from './previews/parts/CustomBannerPreview.svelte';
import BannerMediaPreview from './previews/parts/BannerMediaPreview.svelte';
import IframeSlotPreview from './previews/parts/IframeSlotPreview.svelte';
import RtbSlotPreview from './previews/parts/RtbSlotPreview.svelte';
import NavSidebarPreview from './previews/parts/NavSidebarPreview.svelte';
import BreadcrumbsPreview from './previews/parts/BreadcrumbsPreview.svelte';
import BookCoverPreview from './previews/parts/BookCoverPreview.svelte';
import BookTitlePreview from './previews/parts/BookTitlePreview.svelte';
import BookStatsPreview from './previews/parts/BookStatsPreview.svelte';
import BookSummaryPreview from './previews/parts/BookSummaryPreview.svelte';
import AudioPlayerBarPreview from './previews/parts/AudioPlayerBarPreview.svelte';
import MainLayoutPreview from './previews/parts/MainLayoutPreview.svelte';
import BookmarksEmptyPreview from './previews/parts/BookmarksEmptyPreview.svelte';

/**
 * The single decompose-manifest registry. Add a manifest here (and its preview components
 * in `./previews/`) to make `/dev/ui-board/decompose/<kind>/<id>` work.
 *
 * Keys: manifest keys are `kind:id` (`widget:book-tabs`, `page:book-details`); part ids are
 * local to a manifest. `parent`/`children` use manifest keys; `links` pairs may mix both.
 */
export const decomposeManifests: readonly DecomposeManifest[] = [
	{
		id: 'book-tabs',
		kind: 'widget',
		layer: 'widgets',
		title: 'book-tabs — вкладки тома',
		live: BookTabsLive,
		parent: 'page:book-details',
		children: [],
		size: { w: 780, h: 520 },
		parts: [
			{
				id: 'tabs-root',
				label: 'Tabs.Root — контейнер вкладок',
				layer: 'shared',
				preview: TabsRootPreview,
				caption: 'Контекст value (VolumeTab) + список и контент вкладок.'
			},
			{
				id: 'volume-page-nav',
				label: 'VolumePageNav — бар вкладок',
				layer: 'widgets',
				parent: 'tabs-root',
				preview: TabsNavPreview,
				caption: '4 вкладки и переключатель версии озвучки.'
			},
			{
				id: 'chapters-panel',
				label: 'Панель «Главы»',
				layer: 'widgets',
				parent: 'tabs-root',
				preview: ChaptersPanelPreview,
				caption: 'VolumeChaptersTab → ChapterList (mock-строки, без audioStore).'
			},
			{
				id: 'bookmarks-panel',
				label: 'Панель «Закладки»',
				layer: 'features',
				parent: 'tabs-root',
				preview: BookmarksPanelPreview,
				caption: 'VolumeBookmarksTab: список закладок и действия.'
			},
			{
				id: 'illustrations-panel',
				label: 'Панель «Иллюстрации»',
				layer: 'widgets',
				parent: 'tabs-root',
				preview: IllustrationsPanelPreview,
				caption: 'VolumeIllustrationsTab: спойлеры и «Показать все» (состояние локальное).'
			},
			{
				id: 'comments-panel',
				label: 'Панель «Обсуждение»',
				layer: 'widgets',
				parent: 'tabs-root',
				preview: CommentsPanelPreview,
				caption: 'VolumeDiscussionPanel: TelegramComments.'
			}
		],
		links: [
			['tabs-root', 'volume-page-nav'],
			['tabs-root', 'chapters-panel'],
			['tabs-root', 'bookmarks-panel'],
			['tabs-root', 'illustrations-panel'],
			['tabs-root', 'comments-panel'],
			['volume-page-nav', 'chapters-panel'],
			['volume-page-nav', 'bookmarks-panel'],
			['volume-page-nav', 'illustrations-panel'],
			['volume-page-nav', 'comments-panel']
		]
	},
	{
		id: 'ad-banner',
		kind: 'widget',
		layer: 'widgets',
		title: 'ad-banner — рекламный слот',
		live: AdBannerLive,
		parent: 'page:book-details',
		children: [],
		size: { w: 720, h: 300 },
		parts: [
			{
				id: 'slot-state',
				label: 'resolveAdSlotState — видимость и ротация',
				layer: 'widgets',
				preview: AdSlotStatePreview,
				caption: 'Чистая функция: adsEnabled, hideForSubscribers, расписание, провайдер.'
			},
			{
				id: 'frame-header',
				label: 'AdFrameHeader — шапка «Реклама»',
				layer: 'widgets',
				preview: AdFrameHeaderPreview,
				caption: 'Плашка «Реклама» + ссылка скрытия для подписчиков.'
			},
			{
				id: 'custom-banner',
				label: 'AdCustomBanner — кастомный баннер',
				layer: 'widgets',
				preview: CustomBannerPreview,
				caption: 'Медиа + заголовок + описание + CTA.'
			},
			{
				id: 'banner-media',
				label: 'AdBannerMedia — медиа баннера',
				layer: 'shared',
				parent: 'custom-banner',
				preview: BannerMediaPreview,
				caption: 'img/video по mediaType из настроек баннера.'
			},
			{
				id: 'iframe-slot',
				label: 'AdIframeSlot — внешний iframe',
				layer: 'widgets',
				preview: IframeSlotPreview,
				caption: 'Внешний URL; в превью не загружается.'
			},
			{
				id: 'rtb-slot',
				label: 'AdRtbSlot — контейнер Яндекс RTB',
				layer: 'widgets',
				preview: RtbSlotPreview,
				caption: 'Реальный компонент-контейнер; RTB-скрипт не подключается.'
			}
		],
		links: [
			['slot-state', 'custom-banner'],
			['slot-state', 'iframe-slot'],
			['slot-state', 'rtb-slot'],
			['frame-header', 'custom-banner'],
			['frame-header', 'iframe-slot'],
			['frame-header', 'rtb-slot'],
			['custom-banner', 'banner-media']
		]
	},
	{
		id: 'book-details',
		kind: 'page',
		layer: 'pages',
		title: 'book-details — страница тома',
		live: BookDetailsLive,
		children: ['widget:book-tabs', 'widget:ad-banner'],
		size: { w: 1280, h: 900 },
		parts: [
			{
				id: 'main-layout',
				label: 'MainLayout — повторяемый каркас',
				layer: 'app',
				preview: MainLayoutPreview,
				caption: 'Сайдбар + хлебные крошки + слот страницы + плеер.'
			},
			{
				id: 'app-navigation',
				label: 'AppNavigation / NavSidebar',
				layer: 'widgets',
				parent: 'main-layout',
				preview: NavSidebarPreview,
				caption: 'Навигация сайта в сайдбаре каркаса.'
			},
			{
				id: 'app-breadcrumbs',
				label: 'AppBreadcrumbs',
				layer: 'widgets',
				parent: 'main-layout',
				preview: BreadcrumbsPreview,
				caption: 'Хлебные крошки текущего route.'
			},
			{
				id: 'book-summary',
				label: 'book-summary — шапка тома',
				layer: 'widgets',
				parent: 'main-layout',
				preview: BookSummaryPreview,
				caption: 'VolumeHeader / BookSummary: обложка, статус, заголовок, статистика, действия.'
			},
			{
				id: 'book-cover',
				label: 'BookCover',
				layer: 'entities',
				parent: 'book-summary',
				preview: BookCoverPreview,
				caption: 'Обложка тома.'
			},
			{
				id: 'book-title',
				label: 'BookTitle + автор',
				layer: 'widgets',
				parent: 'book-summary',
				preview: BookTitlePreview,
				caption: 'Заголовок тома, номер и автор.'
			},
			{
				id: 'book-stats',
				label: 'BookStatsChips',
				layer: 'widgets',
				parent: 'book-summary',
				preview: BookStatsPreview,
				caption: 'Чипы: главы, время, лайки.'
			},
			{
				id: 'book-tabs',
				label: 'BookTabs — вложенный виджет',
				layer: 'widgets',
				parent: 'main-layout',
				preview: BookTabsLive,
				caption: 'Манифест widget/book-tabs; здесь — его живое превью.'
			},
			{
				id: 'chapters-list',
				label: 'ChapterList в панели «Главы»',
				layer: 'widgets',
				parent: 'book-tabs',
				preview: ChaptersPanelPreview,
				caption: 'Строки глав с действиями.'
			},
			{
				id: 'bookmarks-empty',
				label: 'BookmarksEmptyState',
				layer: 'widgets',
				parent: 'book-tabs',
				preview: BookmarksEmptyPreview,
				caption: 'Пустое состояние закладок (shared/ui/empty).'
			},
			{
				id: 'discussion-panel',
				label: 'VolumeDiscussionPanel',
				layer: 'widgets',
				parent: 'book-tabs',
				preview: CommentsPanelPreview,
				caption: 'Обсуждение главы.'
			},
			{
				id: 'ad-slot',
				label: 'AdSlot — вложенный виджет',
				layer: 'widgets',
				parent: 'main-layout',
				preview: AdBannerLive,
				caption: 'Манифест widget/ad-banner; здесь — его живое превью.'
			},
			{
				id: 'audio-player',
				label: 'AudioPlayer / GlobalPlayer',
				layer: 'widgets',
				parent: 'main-layout',
				preview: AudioPlayerBarPreview,
				caption: 'Транспорт, прогресс и громкость в подвале каркаса.'
			}
		],
		links: [
			['main-layout', 'app-navigation'],
			['main-layout', 'app-breadcrumbs'],
			['main-layout', 'book-summary'],
			['main-layout', 'book-tabs'],
			['main-layout', 'ad-slot'],
			['main-layout', 'audio-player'],
			['book-summary', 'book-cover'],
			['book-summary', 'book-title'],
			['book-summary', 'book-stats'],
			['book-tabs', 'chapters-list'],
			['book-tabs', 'bookmarks-empty'],
			['book-tabs', 'discussion-panel'],
			['main-layout', 'widget:book-tabs'],
			['main-layout', 'widget:ad-banner']
		]
	}
];

const manifestsByKey = new Map<string, DecomposeManifest>(
	decomposeManifests.map((manifest) => [manifestKey(manifest.kind, manifest.id), manifest])
);

export function listDecomposeManifests(kind?: DecomposeKind): readonly DecomposeManifest[] {
	return kind
		? decomposeManifests.filter((manifest) => manifest.kind === kind)
		: decomposeManifests;
}

export function findDecomposeManifest(kind: string, id: string): DecomposeManifest | undefined {
	if (!isDecomposeKind(kind)) return undefined;
	return manifestsByKey.get(manifestKey(kind, id));
}

export function findDecomposeManifestByKey(key: string): DecomposeManifest | undefined {
	return manifestsByKey.get(key);
}

/** Parent widget/page manifest: explicit `parent`, else the first manifest nesting this one. */
export function manifestParentOf(manifest: DecomposeManifest): DecomposeManifest | undefined {
	const key = manifestKey(manifest.kind, manifest.id);
	if (manifest.parent) return manifestsByKey.get(manifest.parent);
	return decomposeManifests.find((candidate) => candidate.children?.includes(key));
}

/** Nested manifests: explicit `children` plus manifests that declare this one as `parent`. */
export function manifestChildrenOf(manifest: DecomposeManifest): DecomposeManifest[] {
	const key = manifestKey(manifest.kind, manifest.id);
	const keys = new Set<string>(manifest.children ?? []);
	for (const candidate of decomposeManifests) {
		if (candidate.parent === key) keys.add(manifestKey(candidate.kind, candidate.id));
	}
	return [...keys]
		.map((childKey) => manifestsByKey.get(childKey))
		.filter((child): child is DecomposeManifest => Boolean(child));
}

export interface IncomingDecomposeLink {
	manifest: DecomposeManifest;
	links: Array<[string, string]>;
}

/** Explicit `links` in other manifests that point at this manifest key. */
export function incomingDecomposeLinks(manifest: DecomposeManifest): IncomingDecomposeLink[] {
	const key = manifestKey(manifest.kind, manifest.id);
	return decomposeManifests
		.filter((candidate) => candidate !== manifest)
		.map((candidate) => ({
			manifest: candidate,
			links: (candidate.links ?? []).filter(([from, to]) => from === key || to === key)
		}))
		.filter((entry) => entry.links.length > 0);
}
