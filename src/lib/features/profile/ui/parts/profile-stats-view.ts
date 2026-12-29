import { strings } from '$lib/shared/constants';

export type ProfileStatsTab = 'donations' | 'listening' | 'streaks';

export function leaderboardPlaceText(place: number | null): string {
	return place === null ? strings.profile.statsNoPlace : strings.donors.rankPlace(place);
}

export function profileStatsTabFromQuery(value: string | null | undefined): ProfileStatsTab | null {
	return value === 'donations' || value === 'listening' || value === 'streaks' ? value : null;
}
