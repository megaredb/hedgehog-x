export type SeedLayer = 'app' | 'pages' | 'widgets' | 'features' | 'entities' | 'shared';
export type SeedNodeKind = 'layout' | 'widget' | 'part' | 'page';

export interface SeedNode {
	id: string;
	kind: SeedNodeKind;
	layer: SeedLayer;
	/** The first step (0–8) at which the node is present in the world. */
	step: number;
	title: string;
	caption: string;
	/** World-space position and width on the shared canvas. Height is content-driven. */
	x: number;
	y: number;
	width: number;
	/** Which decompose manifest kind the «Разложить» link targets. */
	decompose: 'widget' | 'page';
}

export interface SeedEdge {
	from: string;
	to: string;
}

export interface SeedCameraGroup {
	id: 'all' | 'skeleton' | 'content' | 'pages' | 'links';
	label: string;
	title: string;
	nodeIds: string[] | 'all';
	enableLinks?: boolean;
}

export const SEED_LAST_STEP = 8;

export const seedNodes: SeedNode[] = [
	{
		id: 'main-layout',
		kind: 'layout',
		layer: 'app',
		step: 1,
		title: 'MainLayout',
		caption: 'Схема повторяемого лэйаута: sidebar + breadcrumbs + player + page slot',
		x: 80,
		y: 60,
		width: 1000,
		decompose: 'widget'
	},
	{
		id: 'nav-sidebar',
		kind: 'widget',
		layer: 'app',
		step: 2,
		title: 'nav-sidebar',
		caption: 'Shell левой навигации: бренд, разделы, профиль',
		x: 1180,
		y: 60,
		width: 320,
		decompose: 'widget'
	},
	{
		id: 'page-header',
		kind: 'widget',
		layer: 'app',
		step: 2,
		title: 'page-header',
		caption: 'Шапка страницы: крошки, заголовок, действия',
		x: 1560,
		y: 60,
		width: 760,
		decompose: 'widget'
	},
	{
		id: 'audio-player',
		kind: 'widget',
		layer: 'widgets',
		step: 2,
		title: 'audio-player',
		caption: 'Глобальный плеер: обложка, трек, транспорт, прогресс, скорость',
		x: 1180,
		y: 580,
		width: 1140,
		decompose: 'widget'
	},
	{
		id: 'book-summary',
		kind: 'widget',
		layer: 'widgets',
		step: 3,
		title: 'book-summary',
		caption: 'Hero книги: обложка, статус, название, статистика, действия',
		x: 1180,
		y: 820,
		width: 820,
		decompose: 'widget'
	},
	{
		id: 'book-cover',
		kind: 'part',
		layer: 'entities',
		step: 3,
		title: 'BookCover',
		caption: 'Обложка книги: корешок, титул, издатель',
		x: 2060,
		y: 800,
		width: 250,
		decompose: 'widget'
	},
	{
		id: 'book-status',
		kind: 'part',
		layer: 'entities',
		step: 3,
		title: 'BookStatusBadge',
		caption: 'Статусы книги: хит, новинка, завершена',
		x: 2060,
		y: 1280,
		width: 270,
		decompose: 'widget'
	},
	{
		id: 'book-title',
		kind: 'part',
		layer: 'entities',
		step: 3,
		title: 'BookTitle',
		caption: 'Название, автор, цикл',
		x: 2370,
		y: 800,
		width: 400,
		decompose: 'widget'
	},
	{
		id: 'book-stats',
		kind: 'part',
		layer: 'widgets',
		step: 3,
		title: 'BookStatsChips',
		caption: 'Чипы статистики: лайки, часы, главы, оценка',
		x: 2370,
		y: 1010,
		width: 420,
		decompose: 'widget'
	},
	{
		id: 'book-actions',
		kind: 'part',
		layer: 'features',
		step: 3,
		title: 'book-actions',
		caption: 'book-download / book-share: слушать, скачать, поделиться',
		x: 2370,
		y: 1220,
		width: 420,
		decompose: 'widget'
	},
	{
		id: 'book-tabs',
		kind: 'widget',
		layer: 'widgets',
		step: 4,
		title: 'book-tabs',
		caption: 'Живые вкладки: Главы · Закладки · Иллюстрации · Обсуждение',
		x: 80,
		y: 760,
		width: 1000,
		decompose: 'widget'
	},
	{
		id: 'chapter-list',
		kind: 'widget',
		layer: 'widgets',
		step: 4,
		title: 'chapter-list',
		caption: 'Список глав: номер, название, длительность, состояние прослушивания',
		x: 80,
		y: 1460,
		width: 620,
		decompose: 'widget'
	},
	{
		id: 'bookmarks-empty',
		kind: 'widget',
		layer: 'widgets',
		step: 4,
		title: 'bookmarks-empty',
		caption: 'Пустое состояние закладок с понятным следующим шагом',
		x: 740,
		y: 1460,
		width: 420,
		decompose: 'widget'
	},
	{
		id: 'illustrations-gallery',
		kind: 'widget',
		layer: 'widgets',
		step: 4,
		title: 'illustrations-gallery',
		caption: 'Спойлер-карточки иллюстраций + свитчер «Показать все»',
		x: 80,
		y: 1900,
		width: 700,
		decompose: 'widget'
	},
	{
		id: 'discussion-panel',
		kind: 'widget',
		layer: 'widgets',
		step: 4,
		title: 'discussion-panel',
		caption: 'Обсуждение: сообщения, реакции, поле ответа',
		x: 820,
		y: 1900,
		width: 340,
		decompose: 'widget'
	},
	{
		id: 'ad-banner',
		kind: 'widget',
		layer: 'widgets',
		step: 5,
		title: 'ad-banner',
		caption: 'Рекламный баннер: метка, медиа, оффер, CTA',
		x: 1180,
		y: 1180,
		width: 840,
		decompose: 'widget'
	},
	{
		id: 'book-details',
		kind: 'page',
		layer: 'pages',
		step: 6,
		title: 'pages/book-details',
		caption: 'Полный пресет страницы внутри MainLayout: hero + tabs + главы + баннер',
		x: 1180,
		y: 1640,
		width: 1080,
		decompose: 'page'
	},
	{
		id: 'future-page',
		kind: 'page',
		layer: 'pages',
		step: 7,
		title: 'pages/* (future)',
		caption: 'Слот будущих страниц в MainLayout: каталог, трансляции, подписка',
		x: 2380,
		y: 1470,
		width: 720,
		decompose: 'page'
	}
];

/** Relations revealed at step 8 (and only between nodes already present). */
export const seedEdges: SeedEdge[] = [
	{ from: 'main-layout', to: 'nav-sidebar' },
	{ from: 'main-layout', to: 'page-header' },
	{ from: 'main-layout', to: 'audio-player' },
	{ from: 'main-layout', to: 'book-details' },
	{ from: 'main-layout', to: 'future-page' },
	{ from: 'book-summary', to: 'book-cover' },
	{ from: 'book-summary', to: 'book-status' },
	{ from: 'book-summary', to: 'book-title' },
	{ from: 'book-summary', to: 'book-stats' },
	{ from: 'book-summary', to: 'book-actions' },
	{ from: 'book-tabs', to: 'chapter-list' },
	{ from: 'book-tabs', to: 'bookmarks-empty' },
	{ from: 'book-tabs', to: 'illustrations-gallery' },
	{ from: 'book-tabs', to: 'discussion-panel' },
	{ from: 'book-details', to: 'book-summary' },
	{ from: 'book-details', to: 'book-tabs' },
	{ from: 'book-details', to: 'ad-banner' }
];

export interface SeedStepInfo {
	step: number;
	title: string;
	description: string;
}

export const seedSteps: SeedStepInfo[] = [
	{
		step: 0,
		title: 'Пустой каркас',
		description: 'Холст, HUD, панель и сетка. World пуст, связи выключены.'
	},
	{ step: 1, title: 'MainLayout-схема', description: 'sidebar + breadcrumbs + player + page slot' },
	{
		step: 2,
		title: 'Shell-виджеты',
		description: 'nav-sidebar → page-header → audio-player'
	},
	{
		step: 3,
		title: 'book-summary и части',
		description: 'Hero + BookCover, BookStatusBadge, BookTitle, BookStatsChips, actions'
	},
	{
		step: 4,
		title: 'book-tabs и вложенные',
		description: 'Вкладки + chapter-list, bookmarks-empty, illustrations-gallery, discussion-panel'
	},
	{ step: 5, title: 'ad-banner', description: 'Рекламный баннер: метка, медиа, оффер, CTA' },
	{
		step: 6,
		title: 'pages/book-details',
		description: 'Собранный пресет страницы: hero + tabs + главы + баннер'
	},
	{ step: 7, title: 'pages/* (future)', description: 'Слот будущих страниц и связь с MainLayout' },
	{
		step: 8,
		title: 'Связи и камера',
		description: 'Bezier-связи между узлами; fit и пресеты считают bbox сцены'
	}
];

export const seedCameraGroups: SeedCameraGroup[] = [
	{
		id: 'all',
		label: 'Вся сцена',
		title: 'Fit по bbox всех видимых узлов seed-сцены',
		nodeIds: 'all'
	},
	{
		id: 'skeleton',
		label: 'Каркас',
		title: 'MainLayout и shell-виджеты',
		nodeIds: ['main-layout', 'nav-sidebar', 'page-header', 'audio-player']
	},
	{
		id: 'content',
		label: 'Контент',
		title: 'book-summary, book-tabs и вложенные виджеты',
		nodeIds: [
			'book-summary',
			'book-cover',
			'book-status',
			'book-title',
			'book-stats',
			'book-actions',
			'book-tabs',
			'chapter-list',
			'bookmarks-empty',
			'illustrations-gallery',
			'discussion-panel'
		]
	},
	{
		id: 'pages',
		label: 'Страницы',
		title: 'book-details, ad-banner и future page',
		nodeIds: ['book-details', 'ad-banner', 'future-page']
	},
	{
		id: 'links',
		label: 'Связи',
		title: 'Включить связи и показать все узлы сцены',
		nodeIds: 'all',
		enableLinks: true
	}
];

export function seedNodesAt(step: number): SeedNode[] {
	return seedNodes.filter((node) => node.step <= step);
}
