import { APP_NAME } from './brand.js';

/**
 * Centralized dictionary of user-facing UI strings (Russian).
 */
export const strings = {
	common: {
		appName: APP_NAME,
		loading: 'Загрузка...',
		cancel: 'Отмена',
		delete: 'Удалить',
		close: 'Закрыть',
		search: 'Поиск...',
		notFound: 'Ничего не найдено',
		allBooks: 'Все книги',
		guest: 'Гость',
		signIn: 'Войти в аккаунт',
		signOut: 'Выйти'
	},
	nav: {
		library: 'Библиотека',
		info: 'Информация',
		catalog: 'Каталог',
		bookmarks: 'Закладки',
		history: 'История',
		downloads: 'Загрузки',
		community: 'Сообщество',
		support: 'Поддержать',
		donors: 'Топ донаторов',
		subscription: 'Подписка',
		about: 'О сайте',
		profile: 'Профиль',
		settings: 'Настройки'
	},
	breadcrumbs: {
		home: 'Главная',
		books: 'Книги',
		broadcasts: 'Трансляции',
		bookmarks: 'Закладки',
		history: 'История',
		downloads: 'Загрузки',
		community: 'Сообщество',
		support: 'Поддержать',
		donors: 'Топ донаторов',
		subscription: 'Подписка',
		about: 'О проекте',
		profile: 'Профиль',
		settings: 'Настройки',
		admin: 'Панель управления',
		site: 'Сайт',
		analytics: 'Аналитика',
		chapters: 'Главы',
		volumes: 'Тома',
		illustrations: 'Иллюстрации',
		versions: 'Версии',
		content: 'Контент',
		users: 'Пользователи',
		integrations: 'Интеграции',
		auth: 'Авторизация',
		sharedBookmark: 'Закладка',
		unknown: 'Раздел'
	},
	player: {
		volume: 'Громкость',
		undoSeek: 'Отменить',
		undoSeekTo: 'К',
		addBookmark: 'Добавить закладку',
		bookmarkSaved: 'Закладка сохранена',
		bookmarkNotePlaceholder: 'Заметка (необязательно)...',
		chapterFallback: 'Глава...',
		volumeFallback: 'Том...'
	},
	bookmarks: {
		title: 'Закладки',
		subtitle: 'Сохраненные фрагменты и заметки к аудиокнигам',
		emptyTitle: 'У вас пока нет закладок',
		emptyDescription:
			'Создавайте закладки во время прослушивания с помощью кнопки с иконкой закладки в плеере.',
		addModalTitle: 'Новая закладка',
		addModalDescription: 'Сохраните текущую позицию прослушивания с заметкой.',
		noteLabel: 'Заметка',
		saveBookmark: 'Сохранить закладку',
		deleteBookmark: 'Удалить закладку',
		deleteConfirmTitle: 'Удалить закладку?',
		deleteConfirmDescription:
			'Вы уверены, что хотите удалить эту закладку? Это действие необратимо.',
		jumpToBookmark: 'Слушать фрагмент'
	},
	history: {
		title: 'История прослушиваний',
		subtitle: 'Недавно прослушанные главы и ваш прогресс',
		emptyTitle: 'История прослушиваний пуста',
		emptyDescription: 'Начните слушать аудиокниги в каталоге, и они появятся здесь.',
		resume: 'Продолжить',
		completed: 'Прослушано',
		clearHistory: 'Очистить историю',
		clearConfirmTitle: 'Очистить историю?',
		clearConfirmDescription: 'Вы уверены, что хотите очистить всю локальную историю прослушиваний?',
		yesterday: 'Вчера'
	},
	volume: {
		chaptersTab: 'Главы',
		bookmarksTab: 'Закладки',
		illustrationsTab: 'Иллюстрации',
		commentsTab: 'Обсуждение',
		volumeCompletedTitle: 'Том завершен',
		nextVolume: 'Следующий том',
		volumeFinishedHeading: 'Вы дослушали том!',
		nextVolumeDescription: (num: number | null) =>
			num
				? `Том ${num} подошел к концу. Продолжите историю в следующем томе!`
				: 'Этот том подошел к концу. Продолжите историю в следующем томе!',
		volumeFinishedAll: 'Этот том полностью озвучен и завершен. Спасибо за прослушивание!',
		volumeOngoing:
			'Все вышедшие главы этого тома прослушаны. Озвучка продолжается — ждите новых глав!',
		playNextVolume: 'Воспроизвести следующий том',
		volumeReleasedStatus: 'Том завершен',
		volumeReleasedStatusDesc: 'Все главы тома полностью выпущены.',
		volumeRecordingStatus: 'В процессе озвучки',
		volumeRecordingStatusDesc: 'Новые главы появятся по мере записи. Подпишитесь на уведомления!',
		discussionTitle: 'Обсуждение тома',
		discussionSubtitle: (num: number, title: string) =>
			`Комментарии последней выпущенной главы (${num}: ${title})`
	},
	support: {
		title: 'Поддержать автора',
		cardTransferTitle: 'Перевод по карте',
		copyCard: 'Скопировать номер карты',
		copyCardShort: 'Скопировать карту',
		sberPayAction: 'Перевод',
		bankQrSubtitle: 'Отсканируйте QR-код или нажмите на него',
		cryptoTitle: 'Криптовалюта',
		cryptoSubtitle: 'Выберите сеть и скопируйте адрес или отсканируйте QR-код',
		copyCrypto: 'Скопировать адрес',
		copied: 'Скопировано!',
		qrCodeBtn: 'QR-код',
		cardQrAriaLabel: 'QR-код карты',
		tonQrAriaLabel: 'QR-код GRAM',
		qrModalBankTitle: 'QR-код банковского перевода',
		qrModalBankDesc: 'Отсканируйте камерой смартфона или в приложении банка',
		qrModalTonTitle: 'QR-код кошелька',
		qrModalTonDesc: 'Отсканируйте камерой или в приложении кошелька'
	},
	share: {
		title: 'Поделиться',
		description: 'Отправьте ссылку на весь том или конкретный таймкод главы.',
		whatToSend: 'Что отправить',
		entireVolume: 'Весь том',
		chapterAndTimestamp: 'Глава и таймкод',
		selectChapter: 'Выберите главу:',
		noChapters: 'В этом томе нет доступных глав.',
		setTimestamp: 'Указать таймкод:',
		resetToCurrent: 'Текущее время',
		startOfChapter: 'С начала',
		timePlaceholder: 'ММ:СС',
		directLink: 'Прямая ссылка',
		copy: 'Копировать',
		copied: 'Скопировано',
		forMessengers: 'Для мессенджеров',
		copyText: 'Скопировать текст',
		textCopied: 'Текст скопирован!',
		shareAction: 'Поделиться...',
		shareLink: 'Скопировать ссылку'
	},
	settings: {
		title: 'Настройки',
		subtitle: 'Параметры воспроизведения, сети, кэша и интерфейса.',
		audioSection: 'Воспроизведение',
		seekStep: 'Шаг перемотки',
		seekStepDesc: 'Интервал при нажатии кнопок перемотки в плеере',
		playbackRate: 'Скорость по умолчанию',
		playbackRateDesc: 'Скорость воспроизведения новых глав',
		autoAdvance: 'Автопереход',
		autoAdvanceDesc: 'Автоматически включать следующую главу по окончании текущей',
		wakeLock: 'Не давать экрану гаснуть',
		wakeLockDesc: 'Оставлять экран включённым во время прослушивания. Может расходовать батарею.',
		wakeLockUnsupported: 'Этот браузер не поддерживает блокировку сна экрана.',
		reduceMotion: 'Уменьшить анимации',
		reduceMotionDesc:
			'Останавливать бегущие строки и повторяющиеся анимации. Воспроизведение не затрагивается.',
		networkSection: 'Сеть и зеркала',
		mirrorPreference: 'Активное зеркало CDN',
		mirrorPreferenceDesc: 'Выберите сервер для загрузки аудио и обложек',
		storageSection: 'Хранилище и кэш PWA',
		storageUsage: 'Использовано дискового пространства',
		clearCacheBtn: 'Очистить кэш прослушанных глав',
		syncSection: 'Синхронизация',
		syncStatus: 'Синхронизация с сервером',
		queueCount: 'Действий в очереди:',
		syncNowBtn: 'Синхронизировать сейчас'
	}
} as const;

export default strings;
