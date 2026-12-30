export const GUIDE_STEP_IDS = [
	'welcome',
	'search',
	'searchResults',
	'menuHome',
	'home',
	'menuCatalog',
	'catalog',
	'book',
	'volume',
	'chapters',
	'player',
	'preciseSeek',
	'moments',
	'chapterDownload',
	'menuBroadcasts',
	'broadcasts',
	'menuBookmarks',
	'bookmarks',
	'menuHistory',
	'history',
	'menuDownloads',
	'downloads',
	'menuNotifications',
	'notifications',
	'menuCommunity',
	'community',
	'menuSupport',
	'support',
	'walletLink',
	'boosty',
	'telegramQr',
	'menuDonors',
	'donors',
	'menuAbout',
	'about',
	'menuSubscription',
	'subscription',
	'menuAdmin',
	'admin',
	'menuProfile',
	'profile',
	'menuMore',
	'menuSettings',
	'settings',
	'notificationSettings',
	'pwa',
	'menuFeedback',
	'finale'
] as const;

export type GuideStepId = (typeof GUIDE_STEP_IDS)[number];

/** Bump when the canonical step order changes and old saved order must migrate. */
export const GUIDE_SETTINGS_VERSION = 2;

export interface GuideStepSettings {
	id: GuideStepId;
	enabled: boolean;
	title: string;
	description: string;
	audioUrl: string;
}

export interface GuideSettings {
	version?: number;
	steps: GuideStepSettings[];
}
