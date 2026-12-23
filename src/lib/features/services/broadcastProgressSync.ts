import { getCurrentOwnerId } from '$lib/features/offline-db/syncState';
import { syncEngine } from '$lib/features/services/syncEngine';

class BroadcastProgressSyncService {
	private enqueueChain: Promise<void> = Promise.resolve();

	clear(): void {
		this.enqueueChain = Promise.resolve();
	}

	record(
		broadcastId: string,
		kind: 'live' | 'replay',
		positionSeconds: number,
		isCompleted = false,
		title?: string
	): void {
		if (!broadcastId || !Number.isFinite(positionSeconds)) return;
		const updatedAt = Date.now();
		const ownerPromise = getCurrentOwnerId();
		const next = this.enqueueChain.then(async () => {
			const ownerUserId = await ownerPromise;
			if (!ownerUserId) return;
			await syncEngine.enqueueBroadcastProgress(
				{
					broadcastId,
					kind,
					positionSeconds: Math.max(0, Math.floor(positionSeconds)),
					isCompleted,
					...(title ? { title } : {}),
					updatedAt
				},
				ownerUserId
			);
		});
		this.enqueueChain = next.catch(() => {});
	}

	async awaitPendingEnqueues(): Promise<void> {
		await this.enqueueChain;
	}

	async flush(fetchFn: typeof fetch = fetch): Promise<void> {
		await this.enqueueChain;
		await syncEngine.flushBroadcastProgress(fetchFn, { keepalive: true });
	}
}

export const broadcastProgressSync = new BroadcastProgressSyncService();
