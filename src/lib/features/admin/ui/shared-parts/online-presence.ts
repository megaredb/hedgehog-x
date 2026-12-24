/** Pure metric rows of the admin online card. */
import type { PresenceSummary } from '$lib/shared/lib/presence';
import { adminStrings } from '$lib/shared/constants';

export type OnlineMetricKey = 'total' | 'registered' | 'listening';

export interface OnlineMetric {
	key: OnlineMetricKey;
	label: string;
	value: number;
}

/** Always the same three counters, in the same order as the card markup. */
export function onlineMetrics(summary: PresenceSummary): OnlineMetric[] {
	return [
		{ key: 'total', label: adminStrings.onlineTotalLabel, value: summary.total },
		{ key: 'registered', label: adminStrings.onlineRegisteredLabel, value: summary.registered },
		{ key: 'listening', label: adminStrings.onlineListeningLabel, value: summary.listening }
	];
}
