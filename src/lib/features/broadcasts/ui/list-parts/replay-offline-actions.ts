export type ReplayOfflineActionKey = 'cancel' | 'delete' | 'update' | 'resume' | 'download';

export interface ReplayOfflineActionInput {
	status: string | null;
	stale: boolean;
	hasDownload: boolean;
	hasSnapshot: boolean;
	showActions: boolean;
}

/** Which buttons the offline replay panel shows for the current download state. */
export function replayOfflineActions({
	status,
	stale,
	hasDownload,
	hasSnapshot,
	showActions
}: ReplayOfflineActionInput): ReplayOfflineActionKey[] {
	if (status === 'queued') return hasDownload ? ['cancel', 'delete'] : ['cancel'];
	if (status === 'downloading') return ['cancel', 'delete'];
	if (status === 'downloaded' && hasSnapshot) return ['update', 'delete'];
	if (status === 'error') return stale ? ['update', 'resume', 'delete'] : ['resume', 'delete'];
	if (!showActions) return ['download'];
	return ['download', 'delete'];
}

/** Only the bare download button is stretched full-width on mobile. */
export function isStandaloneReplayDownload(actions: readonly ReplayOfflineActionKey[]): boolean {
	return actions.length === 1 && actions[0] === 'download';
}
