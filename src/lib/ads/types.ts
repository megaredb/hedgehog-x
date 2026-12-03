export type AdPlacementId = 'catalog_top' | 'book_below_volumes' | 'volume_below_chapters';

export type AdProviderKind = 'custom' | 'yandex_rtb' | 'external_iframe';

export const AD_PLACEMENT_META: Record<
	AdPlacementId,
	{ label: string; description: string; defaultHeightPx: number }
> = {
	catalog_top: {
		label: 'Каталог книг (сверху)',
		description: 'Баннер в верхней части страницы каталога /books.',
		defaultHeightPx: 112
	},
	book_below_volumes: {
		label: 'Страница книги (под томами)',
		description: 'Баннер под списком томов на странице /books/[bookId].',
		defaultHeightPx: 112
	},
	volume_below_chapters: {
		label: 'Страница тома (под главами)',
		description: 'Баннер под списком глав на странице /books/[bookId]/[volumeId].',
		defaultHeightPx: 112
	}
};

export const AD_PLACEMENT_IDS: readonly AdPlacementId[] = [
	'catalog_top',
	'book_below_volumes',
	'volume_below_chapters'
];

export interface AdSchedule {
	enabled: boolean;
	/** YYYY-MM-DD (Europe/Moscow), empty string = no limit. */
	startsAt: string;
	/** YYYY-MM-DD (Europe/Moscow), empty string = no limit. */
	endsAt: string;
	/** 1 = Monday ... 7 = Sunday; empty array = every day. */
	days: number[];
	/** HH:mm (Europe/Moscow), empty string = from the start of the day. */
	startTime: string;
	/** HH:mm (Europe/Moscow), empty string = until the end of the day. */
	endTime: string;
}

export const DEFAULT_AD_SCHEDULE: AdSchedule = {
	enabled: false,
	startsAt: '',
	endsAt: '',
	days: [],
	startTime: '',
	endTime: ''
};

export type AdMediaType = 'image' | 'video';

export interface CustomAdBanner {
	id: string;
	enabled: boolean;
	placement: AdPlacementId | 'all';
	title: string;
	description: string;
	ctaLabel: string;
	targetUrl: string;
	imageUrl: string;
	videoUrl: string;
	mediaType: AdMediaType;
	accentColor: string;
	weight: number;
}

export interface AdPlacementConfig {
	enabled: boolean;
	provider: AdProviderKind;
	yandexBlockId: string;
	iframeUrl: string;
	heightPx: number;
	schedule: AdSchedule;
}

export interface AdSettings {
	adsEnabled: boolean;
	hideForSubscribers: boolean;
	placements: Record<AdPlacementId, AdPlacementConfig>;
	banners: CustomAdBanner[];
}

export const DEFAULT_AD_SETTINGS: AdSettings = {
	adsEnabled: false,
	hideForSubscribers: true,
	placements: {
		catalog_top: {
			enabled: true,
			provider: 'custom',
			yandexBlockId: '',
			iframeUrl: '',
			heightPx: 112,
			schedule: { ...DEFAULT_AD_SCHEDULE }
		},
		book_below_volumes: {
			enabled: true,
			provider: 'custom',
			yandexBlockId: '',
			iframeUrl: '',
			heightPx: 112,
			schedule: { ...DEFAULT_AD_SCHEDULE }
		},
		volume_below_chapters: {
			enabled: true,
			provider: 'custom',
			yandexBlockId: '',
			iframeUrl: '',
			heightPx: 112,
			schedule: { ...DEFAULT_AD_SCHEDULE }
		}
	},
	banners: []
};
