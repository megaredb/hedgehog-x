import { DEFAULT_BOOSTY_URL } from '$lib/shared/types';
import { getBoostyDonateUrl } from '$lib/shared/lib/utils';

export interface BoostySupportView {
	displayTitle: string;
	description: string;
	subscribeUrl: string;
	donateUrl: string;
}

export function boostySupportView(input: {
	title?: string;
	description?: string;
	boostyUrl?: string;
}): BoostySupportView {
	const displayTitle = (input.title ?? '').trim() || 'Boosty';
	const subscribeUrl = (input.boostyUrl ?? '').trim() || DEFAULT_BOOSTY_URL;
	return {
		displayTitle,
		description: (input.description ?? '').trim(),
		subscribeUrl,
		donateUrl: getBoostyDonateUrl(subscribeUrl)
	};
}
