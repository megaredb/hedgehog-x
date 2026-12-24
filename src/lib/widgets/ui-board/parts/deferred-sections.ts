import type { Component } from 'svelte';

export interface BoardSectionSpec {
	id: string;
	index: string;
	title: string;
	subtitle: string;
	load: () => Promise<{ default: Component }>;
}

/**
 * Metadata mirrors each section BoardSection header. These modules are intentionally
 * NOT statically imported by UiBoard: Vite dev would otherwise load ~680 modules
 * (~3 MB) before first paint. LazyBoardSection imports one section only when active.
 */
export const deferredSections: BoardSectionSpec[] = [
	{
		id: 'level-shared-ui',
		index: '01',
		title: 'shared/ui — примитивы',
		subtitle:
			'LEVEL 1 · живые матрицы Button, Input/Select/Textarea/Switch, Badge, Progress, Skeleton, Empty и новых Alert / Spinner / StatusBadge. Каждая ячейка — настоящий компонент; реальные состояния — props и атрибуты, CSS-состояния — data-force оверлей, композиции для доски — mock (подписи у ячеек).',
		load: () => import('../sections/Primitives.svelte')
	},
	{
		id: 'level-entities',
		index: '02',
		title: 'entities — доменные сущности',
		subtitle:
			'10 сущностей каталога, трансляций, подписки и админки × 8 состояний. Карточки собраны из настоящих Card, Button, Badge, UserAvatar, Progress и Skeleton; канал и пользователь — живые BroadcastCard и PersonCard.',
		load: () => import('../sections/Entities.svelte')
	},
	{
		id: 'level-features',
		index: '03',
		title: 'features — интерактивные сценарии',
		subtitle:
			'Табы и сегменты, фильтры-чипы, способы оплаты и модальные окна в открытом виде. Каждый сценарий собран из настоящих компонентов; inline-превью диалогов включает modal=false и portalProps с disabled: true.',
		load: () => import('../sections/Features.svelte')
	},
	{
		id: 'level-feature-compositions',
		index: '04',
		title: 'feature compositions — крупные сценарии',
		subtitle:
			'Крупные feature-композиции из shared/ui и entities: статус подписки, график активности и рейтинг слушателей. Это не самостоятельные widgets: они остаются частью feature-сценариев. Сцены статичны (inert): аудио, сеть, Dexie и audioStore не затрагиваются.',
		load: () => import('../sections/Widgets.svelte')
	},
	{
		id: 'level-chrome',
		index: '05',
		title: 'chrome — оболочка приложения',
		subtitle:
			'Реальная оболочка без копий: AppNavigation, AppBreadcrumbs, ThemeSwitchButton и GlobalPlayer смонтированы внутри кадров холста в текущем page-контексте /dev/ui-board.',
		load: () => import('../sections/Chrome.svelte')
	},
	{
		id: 'level-modals',
		index: '06',
		title: 'modals — галерея диалогов',
		subtitle:
			'Реальные самостоятельные modal/dialog-компоненты проекта в открытом состоянии. Каждый смонтирован в собственном кадре холста; данные для показа — демонстрационные.',
		load: () => import('../sections/ModalGallery.svelte')
	},
	{
		id: 'level-inventory',
		index: '07',
		title: 'inventory — полный охват исходников',
		subtitle:
			'Автоматический срез дерева через import.meta.glob: каждый .svelte из src/lib и каждый +page*.svelte из src/routes. Сгруппировано по FSD-слоям — ни один файл не выпадает из доски вручную.',
		load: () => import('../sections/Inventory.svelte')
	},
	{
		id: 'level-pages',
		index: '08',
		title: 'pages — реальные страницы в iframe',
		subtitle:
			'Настоящие маршруты в собственном viewport 1440 × 900: страница сама рисует сайдбар, шапку, breadcrumbs и свои breakpoints. iframe загружается лениво; это live-снимок, а не пересказ разметки.',
		load: () => import('../sections/PageGallery.svelte')
	},
	{
		id: 'level-mobile',
		index: '09',
		title: 'mobile — портретные и ландшафтные артборды',
		subtitle:
			'Реальные маршруты в iframe с настоящими viewport от 320×568 до 1024×768: телефоны, планшет (md) и ландшафт (max-lg:landscape, height ≤ 500, порог lg). @media срабатывают от ширины и высоты iframe, а не от transform-масштаба доски.',
		load: () => import('../sections/Mobile.svelte')
	},
	{
		id: 'level-broadcast',
		index: '10',
		title: 'broadcast — эфир, повтор, доступ',
		subtitle:
			'Живые broadcast/replay-виджеты из features/broadcasts/ui: карточки, обложки, доступ по подписке, программа эфира, вкладки, инфо-панель ведущего, офлайн-повтор и формы. Каждый Specimen импортирует настоящий production-компонент; данные и состояния — board-моки.',
		load: () => import('../sections/Broadcast.svelte')
	},
	{
		id: 'level-broadcast-chat',
		index: '11',
		title: 'broadcast chat — чат, композер, пикеры',
		subtitle:
			'Реальные компоненты чата трансляции: лента сообщений, строка сообщения, композер с вложениями, пикеры упоминаний/эмодзи/иллюстраций/моментов, сетка иллюстраций, панель закладок, инфо-панель ведущего, owner-действия и чекбокс выбора. Данные и обработчики — демонстрационные: сеть, аудио и Dexie не задействованы.',
		load: () => import('../sections/BroadcastChat.svelte')
	},
	{
		id: 'level-player-parts',
		index: '12',
		title: 'player parts — настоящие компоненты плеера',
		subtitle:
			'Каждый образец — реальный компонент из src/lib/widgets/audio-player/ui/player/*.svelte, смонтированный as-is: обёртки Root/ControlBar/ControlGroup, кнопки, транспорт, AudioPlayerSeekBar, AudioSeekSlider с метками и most-replayed, MostReplayedWave, TimeDisplay, Volume/Speed/SleepTimer, Download. Разметка не копируется; board-обёртка BoardGuard лишь перехватывает активацию, меняющую общий audioStore.',
		load: () => import('../sections/PlayerParts.svelte')
	},
	{
		id: 'level-dnd',
		index: '13',
		title: 'drag & drop — механики и состояния',
		subtitle:
			'Реальные DnD-виджеты проекта: HTML5 drag&drop (обложка, плейлист, программа эфира), Pointer Events (кадрирование медиа, touch-перестановка, pan/pinch в лайтбоксе) и file drop. Образцы живые — их можно тянуть, но данные демонстрационные: загрузок в R2 и API-запросов нет.',
		load: () => import('../sections/DragDrop.svelte')
	},
	{
		id: 'level-icons',
		index: '14',
		title: 'icons — полный каталог иконок проекта',
		subtitle:
			'Автосбор по импортам src/**.ts и src/**.svelte: Lucide (barrel и subpath), все 13 brand-icons и локальные обёртки. Тайл показывает исходный экспорт и число файлов, которые его импортируют.',
		load: () => import('../sections/Icons.svelte')
	},
	{
		id: 'level-breakpoints',
		index: '15',
		title: 'breakpoints — пороги вёрстки и live-кадры',
		subtitle:
			'Tailwind v4 по умолчанию (sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536) и все кастомные @media, matchMedia и произвольные варианты из src. Каждый порог подтверждён исходником, а ключевые — computed-стилями Playwright в реальных iframe.',
		load: () => import('../sections/BreakpointLab.svelte')
	}
];
