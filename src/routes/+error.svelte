<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { forceOffline } from '$lib/features/client';
	import { RouteErrorState, resolveRouteError } from '$lib/widgets/layout/route-shell-parts';

	const errorView = $derived(
		resolveRouteError({
			status: page.status,
			message: page.error?.message ?? null,
			offline: page.error?.offline === true,
			browser,
			// navigator.onLine is only readable in the browser; SSR assumes online.
			online: browser ? navigator.onLine : true,
			forceOffline: browser && forceOffline.enabled
		})
	);

	function goBack(): void {
		window.history.back();
	}
</script>

<svelte:head>
	<title>{errorView.documentTitle}</title>
</svelte:head>

<RouteErrorState view={errorView} onBack={goBack} />
