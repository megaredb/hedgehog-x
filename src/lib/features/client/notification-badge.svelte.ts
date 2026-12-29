class NotificationBadgeState {
	count = $state(0);
	private inFlight = false;
	private queued = false;
	private revision = 0;
	private timer: ReturnType<typeof setTimeout> | null = null;

	private syncAppBadge(): void {
		if (typeof navigator === 'undefined') return;
		const nav = navigator as Navigator & {
			setAppBadge?: (count?: number) => Promise<void>;
			clearAppBadge?: () => Promise<void>;
		};
		try {
			if (this.count > 0) void nav.setAppBadge?.(this.count)?.catch(() => {});
			else void nav.clearAppBadge?.()?.catch(() => {});
		} catch {
			// Badging API is optional and may be unavailable in a tab/private mode.
		}
	}

	async refresh(): Promise<void> {
		if (typeof window === 'undefined') return;
		if (this.inFlight) {
			this.queued = true;
			return;
		}
		this.inFlight = true;
		const revisionAtStart = this.revision;
		try {
			const res = await fetch('/api/notifications/unread-count', { cache: 'no-store' });
			if (!res.ok) return;
			const payload = (await res.json()) as { unreadCount?: number };
			// A read response may land while an older count request is still in flight.
			// Never let that stale response undo the fresh unreadCount from a mark-read.
			if (revisionAtStart === this.revision && typeof payload.unreadCount === 'number') {
				this.count = Math.max(0, payload.unreadCount);
				this.syncAppBadge();
			}
		} catch {
			// The bell is best-effort: keep the last known badge on a network error.
		} finally {
			this.inFlight = false;
			if (this.queued) {
				this.queued = false;
				void this.refresh();
			}
		}
	}

	setCount(count: number): void {
		this.revision += 1;
		this.count = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
		this.syncAppBadge();
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => {
			this.timer = null;
			void this.refresh();
		}, 1500);
	}

	clear(): void {
		this.revision += 1;
		this.count = 0;
		this.syncAppBadge();
	}
}

export const notificationBadge = new NotificationBadgeState();
