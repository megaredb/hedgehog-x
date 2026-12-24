import { adminStrings } from '$lib/shared/constants';
import type { AdminHomePageData } from '$lib/server/admin-home-page';

export type AdminHomeCounts = AdminHomePageData['counts'];

export type HomeStatKey =
	'books' | 'volumes' | 'chapters' | 'illustrations' | 'likes' | 'listeners' | 'subscribers';

export interface HomeStatCard {
	key: HomeStatKey;
	label: string;
	count: number;
	subtext: string;
}

export function buildHomeStats(counts: AdminHomeCounts): HomeStatCard[] {
	return [
		{
			key: 'books',
			label: adminStrings.statBooks,
			count: counts.books,
			subtext: adminStrings.statBooksSub
		},
		{
			key: 'volumes',
			label: adminStrings.statVolumes,
			count: counts.volumes,
			subtext: adminStrings.statVolumesSub
		},
		{
			key: 'chapters',
			label: adminStrings.statChapters,
			count: counts.chapters,
			subtext: adminStrings.statChaptersSub
		},
		{
			key: 'illustrations',
			label: adminStrings.statIllustrations,
			count: counts.illustrations,
			subtext: adminStrings.statIllustrationsSub
		},
		{
			key: 'likes',
			label: adminStrings.statLikes,
			count: counts.likes,
			subtext: adminStrings.statLikesSub
		},
		{
			key: 'listeners',
			label: adminStrings.statListeners,
			count: counts.users,
			subtext: adminStrings.statListenersSub
		},
		{
			key: 'subscribers',
			label: adminStrings.statSubscribers,
			count: counts.subscribers,
			subtext: adminStrings.statSubscribersSub
		}
	];
}

export type HomeQuickActionKey = 'book' | 'volume' | 'chapter' | 'illustration';

export interface HomeQuickAction {
	key: HomeQuickActionKey;
	title: string;
	description: string;
	buttonLabel: string;
	newParam: HomeQuickActionKey;
}

export const HOME_QUICK_ACTIONS: HomeQuickAction[] = [
	{
		key: 'book',
		title: adminStrings.addBookTitle,
		description: adminStrings.addBookDesc,
		buttonLabel: adminStrings.createBookBtn,
		newParam: 'book'
	},
	{
		key: 'volume',
		title: adminStrings.addVolumeTitle,
		description: adminStrings.addVolumeDesc,
		buttonLabel: adminStrings.createVolumeBtn,
		newParam: 'volume'
	},
	{
		key: 'chapter',
		title: adminStrings.uploadChapterTitle,
		description: adminStrings.uploadChapterDesc,
		buttonLabel: adminStrings.uploadChapterTitle,
		newParam: 'chapter'
	},
	{
		key: 'illustration',
		title: adminStrings.illustrationTitle,
		description: adminStrings.illustrationDesc,
		buttonLabel: adminStrings.uploadArtBtn,
		newParam: 'illustration'
	}
];
