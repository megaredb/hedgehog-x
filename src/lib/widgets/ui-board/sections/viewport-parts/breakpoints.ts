/**
 * Фактические пороги адаптивной вёрстки hedgehog-x.
 *
 * Tailwind CSS v4: sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536 (rem = px / 16).
 * В src/routes/layout.css @theme не переопределяет --breakpoint-*, поэтому это
 * дефолты фреймворка. Модуль SSR/SW-safe: без window/document на верхнем уровне.
 */

export type WidthBreakpointId = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface WidthBreakpoint {
	id: WidthBreakpointId;
	minWidth: number;
	rem: string;
	/** Что реально переключается на этом пороге. */
	shifts: string[];
	/** Подтверждение: файл + правило и/или computed из Playwright. */
	sources: string[];
}

export const WIDTH_BREAKPOINTS: readonly WidthBreakpoint[] = [
	{
		id: 'sm',
		minWidth: 640,
		rem: '40rem',
		shifts: [
			'Каталог /books: одна колонка → repeat(auto-fit, minmax(16rem, 1fr)); при 640px это две колонки.',
			'Списки /broadcasts: карточки 1 → 2 колонки (sm:grid-cols-2); тулбар и поля форм из колонки в строку.',
			'/subscription и /settings: sm:flex-row, sm:grid-cols-2/4/6, sm:p-6 — плотность и сетки мелких контролов.',
			'Тач-цели: при ширине < 640 (max-sm:*) Button/иконки/табы получают min-h-11 / size-11 (44px); на 640px возвращаются к 36px.'
		],
		sources: [
			'BooksPage.svelte — grid gap-5 sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]',
			'BroadcastsListPage.svelte — sm:grid-cols-2; button.svelte / AppNavigation.svelte — max-sm:min-h-11, max-sm:size-11',
			'Playwright: /books 639px → 607px (1 колонка), 640px → 294px + 294px; кнопка меню 44px → 36px'
		]
	},
	{
		id: 'md',
		minWidth: 768,
		rem: '48rem',
		shifts: [
			'.layout-content: боковые отступы 16px → 32px (md:px-8), заголовки type-display md:text-6xl.',
			'GlobalPlayer: player-mobile (block md:hidden) ↔ player-desktop (hidden md:block); drawer закрывается при matchMedia (min-width: 768px).',
			'Комментарии главы: Drawer direction bottom → right (matchMedia (min-width: 768px)).',
			'Трансляция, 48rem…63.999rem: мини-плеер в потоке получает --broadcast-mobile-player-height: calc(4rem + 2px + safe-bottom).',
			'/subscription: карточки md:grid-cols-2 и md:grid-cols-[minmax(0,1fr)_auto].'
		],
		sources: [
			'GlobalPlayer.svelte — player-desktop/player-mobile, matchMedia(min-width: 768px); ChapterCommentsDrawer.svelte — direction',
			'BroadcastDetailPage.svelte — @media (min-width: 48rem) and (max-width: 63.999rem)',
			'Playwright: /subscription 767px → 1 колонка 687px, 768px → 2 × 318px; /books padding 16px → 32px'
		]
	},
	{
		id: 'lg',
		minWidth: 1024,
		rem: '64rem',
		shifts: [
			'Навигация: сайдбар hidden … lg:flex, мобильная шапка lg:hidden; matchMedia (min-width: 1024px) закрывает мобильный Sheet.',
			'/settings: одна колонка → lg:grid-cols-[280px_minmax(0,1fr)]; меню разделов 2-col grid → вертикальный flex.',
			'Broadcast detail от 1024: desktop-табы (lg:flex), чат-колонка 472px (lg:w-[472px]), десктопный плеер в потоке.',
			'Broadcast detail ниже 1024: портретные mobile-табы или landscape-табы; .player-desktop скрыт, .player-mobile показан.',
			'GlobalPlayer: max-lg:landscape:* — компактные кнопки/сетка в ландшафте ниже lg.',
			'+layout.svelte: при max-width: 1023px скрывается .admin-mobile-chrome.'
		],
		sources: [
			'AppNavigation.svelte — aside lg:flex, header lg:hidden, matchMedia(min-width: 1024px)',
			'SettingsPage.svelte — lg:grid-cols-[280px_minmax(0,1fr)], lg:flex lg:flex-col',
			'BroadcastDetailPage.svelte — @media (min-width: 64rem), max-width: 1023px; BroadcastDesktopTabs/LandscapeTabs/MobileTabs; GlobalPlayer.svelte — max-lg:landscape:*',
			'Playwright: /settings 1023px → aside none, header flex, grid 959px, tabs 2 × 477.5px; 1024px → aside flex, header none, grid 280px + 370px'
		]
	},
	{
		id: 'xl',
		minWidth: 1280,
		rem: '80rem',
		shifts: [
			'/broadcasts: тулбар xl:flex-row xl:items-center xl:justify-between; сетка карточек sm:2 → xl:3 колонки.',
			'Админка и профиль: тамошние тулбары/сетки используют xl:* (AdminSitePage, AdminBroadcastsPage, AdminUsersPage, AdminContentPage, ProfileMomentsPage).'
		],
		sources: [
			'BroadcastsListPage.svelte — xl:flex-row, xl:grid-cols-3; файлы admin/* и profile/* — xl:* (5 + 4 + 3 + 1 + 1 совпадений)',
			'Playwright: /broadcasts 1279px → 2 × 456.5px, 1280px → 3 × 299.3px'
		]
	},
	{
		id: '2xl',
		minWidth: 1536,
		rem: '96rem',
		shifts: [
			'Порог Tailwind существует (96rem / 1536px), но в исходниках нет ни одного 2xl:* класса — вёрстка на 1536px не переключается.'
		],
		sources: [
			'Поиск 2xl: по src/*.{svelte,ts} — 0 совпадений; @theme inline в layout.css не задаёт --breakpoint-2xl.'
		]
	}
];

export interface CustomBreakpointRule {
	id: string;
	query: string;
	when: string;
	effect: string;
	source: string;
}

/** Кастомные @media, matchMedia и произвольные варианты, которые реально есть в src. */
export const CUSTOM_RULES: readonly CustomBreakpointRule[] = [
	{
		id: 'input-font',
		query: '@media (max-width: 640px)',
		when: 'width ≤ 640 (640 включительно)',
		effect: 'input/select/textarea получают font-size: 16px — защита от zoom в iOS Safari.',
		source: 'src/routes/layout.css:138-144'
	},
	{
		id: 'nav-js',
		query: "matchMedia('(min-width: 1024px)')",
		when: 'width ≥ 1024',
		effect:
			'мобильное меню закрывается при переходе в десктопный layout; порог совпадает с lg сайдбара.',
		source: 'src/lib/widgets/header/AppNavigation.svelte:288'
	},
	{
		id: 'max-lg',
		query: 'max-lg:* (Tailwind v4: width < 64rem)',
		when: 'width < 1024',
		effect:
			'База для ниже-lg правил: mobile/landscape tabs, компактный GlobalPlayer, мобильный плеер трансляции. В CSS-правилах эквивалент max-width: 1023px / 63.999rem.',
		source:
			'GlobalPlayer.svelte, BroadcastDetailPage.svelte, BroadcastLandscapeTabs.svelte, BroadcastChatComposer.svelte'
	},
	{
		id: 'max-lg-landscape',
		query: 'max-lg:landscape:*',
		when: 'width < 1024 и orientation: landscape',
		effect:
			'GlobalPlayer: компактные контролы (gap-2, кнопки h-9/h-12, двухколоночная сетка); у трансляции — landscape-табы и чат 48%.',
		source:
			'GlobalPlayer.svelte (27 мест), BroadcastDetailPage.svelte, BroadcastLandscapeTabs.svelte, BroadcastStage.svelte'
	},
	{
		id: 'max-lg-portrait',
		query: 'max-lg:portrait:*',
		when: 'width < 1024 и orientation: portrait',
		effect:
			'BroadcastMobileTabs (portrait:flex) и показ stage/чата по выбранной мобильной вкладке.',
		source: 'BroadcastMobileTabs.svelte:47, BroadcastDetailPage.svelte, BroadcastStage.svelte'
	},
	{
		id: 'broadcast-generated',
		query: 'JS: window.innerWidth < 1024 / matchMedia (max-width: 1023px)',
		when: 'width < 1024',
		effect:
			'showChat() открывает мобильную/landscape-вкладку chat; toggleEmojiPicker() на узком экране открывает общий emoji-picker вместо inline.',
		source: 'broadcasts/model/page-controller.svelte.ts:301, BroadcastChatComposer.svelte:157'
	},
	{
		id: 'broadcast-mid',
		query: '@media (min-width: 48rem) and (max-width: 63.999rem)',
		when: '768 ≤ width < 1024',
		effect:
			'На странице трансляции мини-плеер в потоке получает высоту calc(4rem + 2px + safe-bottom).',
		source: 'src/lib/features/broadcasts/ui/BroadcastDetailPage.svelte:750-754'
	},
	{
		id: 'broadcast-landscape',
		query: '@media (orientation: landscape) and (max-width: 1023px)',
		when: 'width ≤ 1023 и landscape',
		effect:
			'.global-audio-player фиксируется слева внизу шириной calc(52% - 1rem) (100% при свёрнутом чате); .player-desktop скрыт, .player-mobile показан.',
		source: 'src/lib/features/broadcasts/ui/BroadcastDetailPage.svelte:785-814'
	},
	{
		id: 'showcase-short-landscape',
		query: '@media (orientation: landscape) and (max-height: 500px) and (max-width: 1100px)',
		when: 'landscape && height ≤ 500 && width ≤ 1100',
		effect:
			'Главная showcase: скрыты .showcase-all-books и scroll indicator; секции прижаты вниз, заголовок 1.5rem, кнопки 2.375rem; .showcase-nav компактнее.',
		source: 'HomePage.svelte:214, ShowcaseItem.svelte:62, ShowcaseNav.svelte:77'
	},
	{
		id: 'support-short',
		query: '@media (orientation: landscape) and (max-height: 500px)',
		when: 'landscape && height ≤ 500',
		effect: 'SupportCardModal: .support-card-stage zoom: 0.68.',
		source: 'src/lib/features/support/ui/SupportCardModal.svelte:475'
	},
	{
		id: 'showcase-crop',
		query: '@media (max-width: 1024px) and (orientation: landscape)',
		when: 'width ≤ 1024 и landscape (1024 включительно)',
		effect:
			'Главная showcase: object-position берётся из --home-image-landscape / --home-video-landscape (админские кропы). При width ≥ 768 действует и сброс из min-width: 768px (50% 50%), но landscape-правило идёт позже в файле.',
		source: 'src/routes/layout.css:520-534'
	},
	{
		id: 'online-card',
		query: 'min-[360px]:grid-cols-2',
		when: 'width ≥ 360',
		effect: 'Admin OnlineCard: 1 → 2 колонки; на ≥ 640 ещё sm:grid-cols-3.',
		source: 'src/lib/features/admin/ui/OnlineCard.svelte:77'
	}
];

export interface ViewportFlags {
	width: number;
	height: number;
	orientation: 'portrait' | 'landscape';
	sm: boolean;
	md: boolean;
	lg: boolean;
	xl: boolean;
	twoXl: boolean;
	/** (orientation: landscape) and (max-height: 500px) and (max-width: 1100px) */
	shortLandscapeShowcase: boolean;
	/** @media (max-width: 1024px) and (orientation: landscape) */
	landscapeCrop: boolean;
	/** @media (orientation: landscape) and (max-height: 500px) */
	shortLandscapeModal: boolean;
}

/** Чистая функция: какие правила активны для viewport заданного размера. */
export function viewportFlags(width: number, height: number): ViewportFlags {
	const orientation = width > height ? 'landscape' : 'portrait';
	return {
		width,
		height,
		orientation,
		sm: width >= 640,
		md: width >= 768,
		lg: width >= 1024,
		xl: width >= 1280,
		twoXl: width >= 1536,
		shortLandscapeShowcase: orientation === 'landscape' && height <= 500 && width <= 1100,
		landscapeCrop: width <= 1024 && orientation === 'landscape',
		shortLandscapeModal: orientation === 'landscape' && height <= 500
	};
}

export interface ThresholdPair {
	id: string;
	breakpoint: WidthBreakpointId;
	path: string;
	height: number;
	before: { width: number; label: string };
	after: { width: number; label: string };
	evidence: string;
}

/** Пары соседних ширин для live-проверки порогов в BreakpointLab. */
export const THRESHOLD_PAIRS: readonly ThresholdPair[] = [
	{
		id: 'sm',
		breakpoint: 'sm',
		path: '/books',
		height: 820,
		before: { width: 639, label: '639px · ещё ниже sm' },
		after: { width: 640, label: '640px · sm включён' },
		evidence:
			'Каталог: 1 колонка (607px) → 2 колонки (294px + 294px); кнопка меню 44px → 36px (max-sm:size-11 снимается).'
	},
	{
		id: 'md',
		breakpoint: 'md',
		path: '/subscription',
		height: 900,
		before: { width: 767, label: '767px · ещё ниже md' },
		after: { width: 768, label: '768px · md включён' },
		evidence:
			'Сетка карточек 1 колонка (687px) → 2 колонки (318px + 318px); .layout-content padding 16px → 32px.'
	},
	{
		id: 'lg',
		breakpoint: 'lg',
		path: '/settings',
		height: 768,
		before: { width: 1023, label: '1023px · ещё ниже lg' },
		after: { width: 1024, label: '1024px · lg включён' },
		evidence:
			'Сайдбар приложения none → flex, мобильная шапка flex → none; настройки 959px → 280px + 370px, вкладки 2 × 477.5px → column.'
	},
	{
		id: 'xl',
		breakpoint: 'xl',
		path: '/broadcasts',
		height: 820,
		before: { width: 1279, label: '1279px · ещё ниже xl' },
		after: { width: 1280, label: '1280px · xl включён' },
		evidence:
			'Сетка карточек 2 × 456.5px → 3 × 299.3px; тулбар фильтров из колонки в строку (xl:flex-row).'
	}
];
