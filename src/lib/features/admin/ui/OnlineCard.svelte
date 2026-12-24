<script lang="ts">
	import { browser } from '$app/environment';
	import { Activity } from '@lucide/svelte';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { adminStrings } from '$lib/shared/constants';
	import {
		PRESENCE_POLL_MS,
		type PresenceAdminResponse,
		type PresenceSummary
	} from '$lib/shared/lib/presence';
	import { OnlineMetricsGrid } from '$lib/features/admin/ui/shared-parts';

	let {
		initial,
		onUpdate
	}: {
		initial: PresenceSummary;
		onUpdate?: (snapshot: PresenceAdminResponse) => void;
	} = $props();

	// Writable derived: SSR/load values are the base, polling overrides until the
	// next invalidated load supplies a fresh snapshot.
	let summary = $derived<PresenceSummary>(initial);

	$effect(() => {
		if (!browser) return;
		let stopped = false;
		let inFlight = false;
		const refresh = async () => {
			if (stopped || inFlight || document.visibilityState !== 'visible') return;
			inFlight = true;
			try {
				const response = await fetch('/api/presence', {
					headers: { accept: 'application/json' },
					cache: 'no-store'
				});
				if (!response.ok) return;
				const payload = (await response.json()) as PresenceAdminResponse;
				if (stopped || !payload?.summary) return;
				summary = payload.summary;
				onUpdate?.(payload);
			} catch {
				// Best-effort: keep the last known snapshot until the next poll.
			} finally {
				inFlight = false;
			}
		};
		const onVisibility = () => {
			if (document.visibilityState === 'visible') void refresh();
		};
		document.addEventListener('visibilitychange', onVisibility);
		// Refresh immediately on mount so the SSR counters are never left stale.
		void refresh();
		const timer = window.setInterval(() => void refresh(), PRESENCE_POLL_MS);
		return () => {
			stopped = true;
			window.clearInterval(timer);
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});
</script>

<Card class="border-border/60">
	<CardContent class="py-3">
		<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
			<div class="flex items-center gap-2">
				<span
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-success-500/10 text-success-600 dark:text-success-400"
				>
					<Activity class="h-4 w-4" />
				</span>
				<div>
					<p class="text-sm font-semibold">{adminStrings.onlineCardTitle}</p>
					<p class="text-xs text-muted-foreground">{adminStrings.onlineCardHint}</p>
				</div>
			</div>
			<OnlineMetricsGrid {summary} />
		</div>
	</CardContent>
</Card>
