export const GUIDE_STEP_IDS = [
	'welcome',
	'search',
	'searchResults',
	'catalog',
	'book',
	'volume',
	'chapters',
	'player',
	'preciseSeek',
	'moments',
	'chapterDownload',
	'bookmarks',
	'history',
	'downloads',
	'pwa',
	'profile',
	'notifications',
	'notificationSettings',
	'subscription',
	'support',
	'walletLink',
	'boosty',
	'telegramQr',
	'broadcasts',
	'finale'
] as const;

export type GuideStepId = (typeof GUIDE_STEP_IDS)[number];

export interface GuideStepSettings {
	id: GuideStepId;
	enabled: boolean;
	title: string;
	description: string;
	audioUrl: string;
}

export interface GuideSettings {
	steps: GuideStepSettings[];
}
