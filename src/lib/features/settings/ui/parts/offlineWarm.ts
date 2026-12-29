import { strings } from '$lib/shared/constants';

export type OfflineWarmStatus = 'idle' | 'preparing' | 'running' | 'paused' | 'done';

export interface OfflineWarmState {
	status: OfflineWarmStatus;
	paused: boolean;
	completed: number;
	total: number;
	bytesDone: number;
	bytesTotal: number;
	etaSeconds: number;
}

export function offlineWarmStatusText(state: OfflineWarmState, label: string): string {
	if (state.status === 'done') return strings.settings.pwaWarmDone;
	if (state.paused) return strings.settings.pwaWarmPaused;
	if (state.status === 'running') return strings.settings.pwaWarmRunning(label);
	if (state.status === 'preparing') return strings.settings.pwaWarmPreparing;
	return strings.settings.pwaWarmIdle;
}

/** Byte progress wins while it is known; otherwise fall back to task counts. */
export function offlineWarmPercent(
	state: Pick<OfflineWarmState, 'bytesDone' | 'bytesTotal' | 'completed' | 'total'>
): number {
	if (state.bytesTotal > 0) return Math.min(100, (state.bytesDone / state.bytesTotal) * 100);
	if (state.total > 0) return Math.min(100, (state.completed / state.total) * 100);
	return 0;
}

export interface OfflineWarmActions {
	showPauseResume: boolean;
	showManualWarm: boolean;
	manualWarmDisabled: boolean;
}

export function offlineWarmActions(
	state: Pick<OfflineWarmState, 'status' | 'paused'>,
	isOnline: boolean,
	offlineWarmAllowed: boolean
): OfflineWarmActions {
	return {
		showPauseResume: state.status === 'running' || state.paused,
		showManualWarm:
			isOnline && (!offlineWarmAllowed || state.status === 'idle' || state.status === 'done'),
		manualWarmDisabled: state.status === 'preparing' || state.status === 'running'
	};
}
