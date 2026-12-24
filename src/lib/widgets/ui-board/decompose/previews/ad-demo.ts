import { DEFAULT_AD_SETTINGS, type AdSettings, type CustomAdBanner } from '$lib/entities/ad';

/** Deterministic mock inputs for the ad-banner previews (no admin settings / network). */
export const demoAdBanner: CustomAdBanner = {
	id: 'demo-volume-banner',
	enabled: true,
	placement: 'volume_below_chapters',
	title: 'HEDGEHOG.INC — аудиокниги без рекламы',
	description: 'Подписка Premium открывает трансляции, чат и запись эфиров.',
	ctaLabel: 'Подробнее',
	targetUrl: '/subscription',
	imageUrl: '/img/overlord.webp',
	videoUrl: '',
	mediaType: 'image',
	accentColor: '#059669',
	weight: 1
};

export const demoAdSettings: AdSettings = {
	...DEFAULT_AD_SETTINGS,
	adsEnabled: true,
	hideForSubscribers: true,
	banners: [demoAdBanner],
	placements: {
		...DEFAULT_AD_SETTINGS.placements,
		volume_below_chapters: {
			...DEFAULT_AD_SETTINGS.placements.volume_below_chapters,
			enabled: true,
			provider: 'custom',
			heightPx: 112
		}
	}
};

export const demoAdViewer = { subscriptionActive: false, isAdmin: false };

/** Fixed midday tick keeps SSR and hydration on the same rotation seed. */
export const demoAdNow = new Date(2026, 0, 15, 12, 0, 0);
