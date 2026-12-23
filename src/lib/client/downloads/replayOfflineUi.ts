import type { OfflineDownload } from '$lib/client/db';
import type { BroadcastReplaySnapshot } from '$lib/broadcasts/replay-snapshot';

export interface BroadcastReplayOfflineUi {
	snapshot: BroadcastReplaySnapshot | null;
	download: OfflineDownload | null;
	progress: { percentage: number; downloadedBytes: number; totalBytes: number };
	error: string;
	busy: boolean;
	onDownload: () => void | Promise<void>;
	onUpdate: () => void | Promise<void>;
	onResume: () => void | Promise<void>;
	onCancel: () => void | Promise<void>;
	onDelete: () => void | Promise<void>;
}
