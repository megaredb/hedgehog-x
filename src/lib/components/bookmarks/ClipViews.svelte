<script lang="ts">
	import { Eye } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	interface Props {
		clipId: string;
		initialCount: number;
		/** Owner previews are not counted as views. */
		track?: boolean;
	}

	let { clipId, initialCount, track = false }: Props = $props();
	// Writable derived: follows the server-rendered count on navigation and accepts the
	// beacon response until the next sanitized count arrives.
	let viewsCount = $derived(initialCount);

	// The view is recorded only after the page is actually shown, never in the SSR load
	// (so hover preloads of the link no longer inflate views). Best-effort: failures keep
	// the server-rendered count. Re-runs when client-side navigation switches to another
	// clip without remounting the page component.
	$effect(() => {
		if (!track) return;
		const id = clipId;
		let cancelled = false;
		void (async () => {
			try {
				const res = await fetch(`/api/clips/${encodeURIComponent(id)}/view`, {
					method: 'POST'
				});
				if (!res.ok) return;
				const payload = (await res.json()) as { viewsCount?: unknown };
				if (!cancelled && typeof payload.viewsCount === 'number') {
					viewsCount = payload.viewsCount;
				}
			} catch {
				// Ignore network errors: views are analytics-like, not critical.
			}
		})();
		return () => {
			cancelled = true;
		};
	});
</script>

<span class="inline-flex items-center gap-1" title={strings.clipPage.viewsTitle}>
	<Eye class="h-3.5 w-3.5" />
	{viewsCount}
</span>
