/** Dev-only UI board has its own provider tree and no app chrome. */
export function isDevBoardRoute(pathname: string): boolean {
	return pathname === '/dev/ui-board' || pathname.startsWith('/dev/ui-board/');
}

/** Broadcast pages render their own full-height chrome without breadcrumbs. */
export function showsAppBreadcrumbs(pathname: string): boolean {
	return !pathname.startsWith('/broadcasts/');
}

/** Minimal slice of the offline-pages state used by the warm-up banner. */
export interface OfflineWarmState {
	paused: boolean;
	completed: number;
	total: number;
	bytesDone: number;
	bytesTotal: number;
	etaSeconds: number;
}

/**
 * The banner is shown while the warm-up is running, or while it is paused and
 * warming is allowed at all (installed PWA or the admin-wide setting).
 */
export function isOfflineWarmBannerVisible(input: {
	browser: boolean;
	offlineWarmAllowed: boolean;
	status: string;
}): boolean {
	return (
		input.browser &&
		(input.status === 'running' || (input.offlineWarmAllowed && input.status === 'paused'))
	);
}

/** Bytes win over object counts; the result is a clamped CSS width percentage. */
export function offlineWarmPercent(
	state: Pick<OfflineWarmState, 'bytesDone' | 'bytesTotal' | 'completed' | 'total'>
): number {
	const ratio =
		state.bytesTotal > 0
			? state.bytesDone / state.bytesTotal
			: state.total > 0
				? state.completed / state.total
				: 0;
	if (!Number.isFinite(ratio)) return 0;
	return Math.min(100, Math.max(0, ratio * 100));
}

/**
 * While forced offline, resuming the warm-up is pointless: the settings page
 * is where the user can turn the mode off, so the banner navigates there.
 */
export function offlineWarmResumeMode(forceOfflineEnabled: boolean): 'settings' | 'resume' {
	return forceOfflineEnabled ? 'settings' : 'resume';
}
