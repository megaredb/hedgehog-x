class NotificationBadgeState {
	count = $state(0);
	private inFlight = false;
	private timer: ReturnType<typeof setTimeout> | null = null;

	async refresh(): Promise<void> {
		if (typeof window === 'undefined' || this.inFlight) return;
		this.inFlight = true;
		try {
			const res = await fetch('/api/notifications/unread-count', { cache: 'no-store' });
			if (!res.ok) return;
			const payload = (await res.json()) as { unreadCount?: number };
			if (typeof payload.unreadCount === 'number') this.count = Math.max(0, payload.unreadCount);
		} catch {
			// The bell is best-effort: keep the last known badge on a network error.
		} finally {
			this.inFlight = false;
		}
	}

	setCount(count: number): void {
		this.count = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => {
			this.timer = null;
			void this.refresh();
		}, 1500);
	}

	clear(): void {
		this.count = 0;
	}
}

export const notificationBadge = new NotificationBadgeState();
