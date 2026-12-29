/**
 * Non-reactive refs shared by the audio provider modules. Mutations here must
 * never trigger re-renders, so this state stays plain (no `$state`).
 */
export interface AudioProviderRuntime {
	errorRetryCount: number;
	loadSeq: number;
	lastUpdateTime: number;
	lastProgressSaveTime: number;
	lastBroadcastProgressTime: number;
	lastMediaSessionUpdate: number;
	prevTrackKey: string | null;
	pageHidden: boolean;
	replayBoundaryPauseGuard: boolean;
	replayBoundaryHandler: (() => void) | null;
}

export function createAudioProviderRuntime(): AudioProviderRuntime {
	return {
		errorRetryCount: 0,
		loadSeq: 0,
		lastUpdateTime: 0,
		lastProgressSaveTime: 0,
		lastBroadcastProgressTime: 0,
		lastMediaSessionUpdate: 0,
		prevTrackKey: null,
		pageHidden: false,
		replayBoundaryPauseGuard: false,
		replayBoundaryHandler: null
	};
}
