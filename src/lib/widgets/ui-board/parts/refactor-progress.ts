// Single source of truth for the UI refactor programme shown on the board.
// Update slice status here after each accepted vertical slice (and keep the board in sync).

export type RefactorSliceStatus = 'done' | 'partial' | 'in_progress' | 'todo';

export interface RefactorSlice {
	id: string;
	title: string;
	prefixes: string[];
	status: RefactorSliceStatus;
	note?: string;
}

export interface RefactorFoundationItem {
	label: string;
	status: 'done' | 'in_progress' | 'todo';
	note: string;
}

export const refactorBaseline = {
	productionSvelteFiles: 357,
	svelteLines: 58075,
	largeFiles: 29,
	largeFileLines: 30805
};

/** Recalculation command: see docs/TESTING.md (UI/UX-доска). */
export const refactorFoundation: RefactorFoundationItem[] = [
	{
		label: 'Семантические токены',
		status: 'done',
		note: 'success / warning / info, focus, pressed, градиенты; 504 замены status-классов.'
	},
	{
		label: 'FSD-границы и публичные API',
		status: 'done',
		note: 'Проверка scripts/check-fsd-boundaries.mjs; barrel-импорты обязательны.'
	},
	{
		label: 'Карта проекта на доске',
		status: 'done',
		note: '16 уровней, инвентарь, provenance real/forced/mock и breakdown по элементу.'
	},
	{
		label: 'Definition of Done для самостоятельного компонента',
		status: 'done',
		note: 'Пилот downloads подтвердил критерии: компонент + page-контейнер, реальные props, доска, проверки.'
	}
];

export const refactorSlices: RefactorSlice[] = [
	{
		id: 'downloads',
		title: 'downloads — загрузки',
		prefixes: ['src/lib/features/downloads/ui/'],
		status: 'done',
		note: 'Пилот принят: 539→332 строки, 5 частей + groupDownloadChapters + тест; downloads board specimen real; check/lint/build/e2e зелёные.'
	},
	{
		id: 'shared-ui',
		title: 'shared/ui — примитивы',
		prefixes: ['src/lib/shared/ui/'],
		status: 'done',
		note: '3 владельца: date-time-picker 457→155, ImageLightbox 391→181, common/overlay/pagination, controls/brand-icons. Shared field classes, BrandIcon, DialogCloseButton, helpers + unit-тесты; 3 board helpers; 186 specimens.'
	},
	{
		id: 'player',
		title: 'audio-player — части плеера',
		prefixes: ['src/lib/widgets/audio-player/'],
		status: 'done',
		note: '4 владельца: GlobalPlayer 1740→772, audio-provider 1374→1134, BroadcastProgramSeekBar 528→292, audio-seek-slider 450→272; 68 новых файлов (16 UI global + seek/control parts, 6 pure provider-модулей, тесты); 3 набора real-specimen. В контейнерах осталась оркестрация state/effects.'
	},
	{
		id: 'broadcasts',
		title: 'broadcasts — эфир, replay, чат',
		prefixes: ['src/lib/features/broadcasts/'],
		status: 'done',
		note: '3 владельца: chat / detail+program / list+form+pickers. MessageRow 979→358, EmojiPicker 712→164, DetailPage 815→347, ProgramPanel 880→259, ListPage 383→186; 3 набора board specimens; check/lint/unit 960/build зелёные.'
	},
	{
		id: 'chrome',
		title: 'chrome — AppNavigation / layout',
		prefixes: ['src/lib/widgets/header/', 'src/lib/widgets/layout/'],
		status: 'done',
		note: 'AppNavigation 1182→367: 15 header-parts + nav-model/13 unit; AppBreadcrumbs 121→50 + BreadcrumbTrail/6 unit; ThemeSwitchButton на Button; Chrome board 10 specimens / 25 state cells.'
	},
	{
		id: 'admin-site',
		title: 'admin/site — сайт',
		prefixes: ['src/lib/features/admin/ui/site/'],
		status: 'done',
		note: 'AdminSitePage 3114→284: 5 вкладок (about/support/community/ads/settings) + селекты в site-parts (36 файлов), site-page/18 unit, 6 board specimens.'
	},
	{
		id: 'admin-content',
		title: 'admin/content — книги, главы, иллюстрации',
		prefixes: ['src/lib/features/admin/ui/content/'],
		status: 'done',
		note: '4 владельца: AdminContentPage 2556→625, ChapterDialog 1069→269, TimelineStudio 615→204, DriveImportDialog 799→418; media fields и dialogs; 5 новых parts-папок, 68 .svelte; cycle вынесен в home-media-parts; 4 board helpers.'
	},
	{
		id: 'admin-users',
		title: 'admin/users — пользователи и интеграции',
		prefixes: ['src/lib/features/admin/ui/users/'],
		status: 'done',
		note: 'AdminUsersPage 1775→302, AdminUserIntegrationsPage 364→75; 34 users-parts (29 Svelte) + 30 unit; 6 board specimens; smoke admin/users и интеграций — 0 pageerror.'
	},
	{
		id: 'admin-media',
		title: 'admin/media — медиатека',
		prefixes: ['src/lib/features/admin/ui/media/'],
		status: 'done',
		note: 'MediaLibraryBrowser 1569→449, AdminMediaPage 217→37, R2OrphanCleanupCard 204→111; 29 media-parts + 28 unit; 6 board specimens; admin/media smoke 0 pageerror.'
	},
	{
		id: 'admin-broadcasts',
		title: 'admin/broadcasts — управление эфирами',
		prefixes: ['src/lib/features/admin/ui/broadcasts/'],
		status: 'done',
		note: '2 владельца: AdminBroadcastsPage 929→165, NewPage 187→21, AssetsPage 1103→432, TelegramStickerImportDialog 213→168; 52 файла в parts-папках + 55 unit; 2 board helpers; smoke всех 3 страниц.'
	},
	{
		id: 'admin-rest',
		title: 'admin — аналитика, ошибки, уведомления и остальное',
		prefixes: ['src/lib/features/admin/ui/'],
		status: 'done',
		note: '3 владельца: analytics 674→40, errors 380→78, home 237→25, notifications 968→73, moments 321→44, subscriptions 147→24, ads/shared UI; 3 набора board specimens + 93 unit.'
	},
	{
		id: 'account',
		title: 'settings + subscription + auth/profile',
		prefixes: [
			'src/lib/features/settings/ui/',
			'src/lib/features/subscription/ui/',
			'src/lib/features/auth/ui/',
			'src/lib/features/profile/ui/'
		],
		status: 'done',
		note: '3 владельца: settings, subscription+donors, profile/auth. SettingsPage 1272→562, SubscriptionPage 1083→98, DonorsPage 301→49, ProfilePage 808→248, ProfileMomentsPage 454→81, AuthPage 209→134; 51 новая Svelte-часть + хелперы/тесты, 15 real board specimens.'
	},
	{
		id: 'volume',
		title: 'volume — книга и главы',
		prefixes: ['src/lib/features/volume/ui/'],
		status: 'done',
		note: '4 владельца: VolumeHeader 814→320, ChaptersTab 650→344, Bookmarks 431→152, Illustrations 388→156, BookVolumePage 481→319, BookPage 401→119, BooksPage 90→23, Completion 140→87; 42 новых Svelte-части + 4 набора board specimens.'
	},
	{
		id: 'support',
		title: 'support — Boosty и кошельки',
		prefixes: ['src/lib/features/support/ui/'],
		status: 'done',
		note: '2 владельца: SupportBlock 387→104, SupportCardModal 480→143, TonWalletConnect 406→250, BoostySupportModal 91→22; block/modal parts + 63 unit; 2 набора board specimens (12 total).'
	},
	{
		id: 'feature-other',
		title: 'остальные features',
		prefixes: ['src/lib/features/'],
		status: 'done',
		note: '4 владельца: bookmarks 585→231/592→353/451→211/387→196; about/comments/share 1283→471; showcase/notifications/moments; ads 210→74, chat 55→50; 157 specimens. 4 helper-набора + 157 новых unit.'
	},
	{
		id: 'routes',
		title: 'routes — page wrappers',
		prefixes: ['src/routes/'],
		status: 'done',
		note: 'root +layout 237→146, +error 94→28, admin/+layout 233→15, privacy/terms/support →7; route-shell/admin shell/legal parts + 46 unit; 35 тонких wrapper-файлов (≤6 строк) проверены отдельно; 2 board helpers.'
	}
];

export const refactorNext: string | null = null;
