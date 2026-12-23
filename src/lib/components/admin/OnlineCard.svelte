<script lang="ts">
	import { browser } from '$app/environment';
	import { Activity, Headphones, UserCheck, Users } from '@lucide/svelte';
	import { Card, CardContent } from '$lib/components/ui/card';
	import adminStrings from '$lib/constants/strings-admin';
	import {
		PRESENCE_POLL_MS,
		type PresenceAdminResponse,
		type PresenceSummary
	} from '$lib/presence';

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

<Card
	class="border-emerald-500/20 bg-linear-to-br from-emerald-500/5 via-background to-amber-500/5"
>
	<CardContent class="py-3">
		<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
			<div class="flex items-center gap-2">
				<span
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
				>
					<Activity class="h-4 w-4" />
				</span>
				<div>
					<p class="text-sm font-semibold">{adminStrings.onlineCardTitle}</p>
					<p class="text-[11px] text-muted-foreground">{adminStrings.onlineCardHint}</p>
				</div>
			</div>
			<dl
				class="grid w-full grid-cols-1 gap-x-4 gap-y-2 min-[360px]:grid-cols-2 sm:w-auto sm:grid-cols-3 sm:gap-8"
			>
				<div class="min-w-0">
					<dt class="flex min-w-0 items-center gap-1 text-[10px] font-medium text-muted-foreground">
						<Users class="h-3 w-3 shrink-0" />
						<span class="min-w-0 leading-tight break-words">{adminStrings.onlineTotalLabel}</span>
					</dt>
					<dd class="mt-0.5 text-xl font-bold tracking-tight tabular-nums">{summary.total}</dd>
				</div>
				<div class="min-w-0">
					<dt class="flex min-w-0 items-center gap-1 text-[10px] font-medium text-muted-foreground">
						<UserCheck class="h-3 w-3 shrink-0" />
						<span class="min-w-0 leading-tight break-words"
							>{adminStrings.onlineRegisteredLabel}</span
						>
					</dt>
					<dd class="mt-0.5 text-xl font-bold tracking-tight tabular-nums">
						{summary.registered}
					</dd>
				</div>
				<div class="min-w-0">
					<dt class="flex min-w-0 items-center gap-1 text-[10px] font-medium text-muted-foreground">
						<Headphones class="h-3 w-3 shrink-0" />
						<span class="min-w-0 leading-tight break-words"
							>{adminStrings.onlineListeningLabel}</span
						>
					</dt>
					<dd class="mt-0.5 text-xl font-bold tracking-tight tabular-nums">
						{summary.listening}
					</dd>
				</div>
			</dl>
		</div>
	</CardContent>
</Card>
