import { strings } from '$lib/shared/constants';

export type ProfileStatsTab = 'donations' | 'listening' | 'streaks';

export function leaderboardPlaceText(place: number | null): string {
	return place === null ? strings.profile.statsNoPlace : strings.donors.rankPlace(place);
}
