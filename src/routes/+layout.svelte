<script lang="ts">
	import './layout.css';
	import { AppNavigation } from '$lib/widgets/header';
	import { AppBreadcrumbs } from '$lib/widgets/layout';
	import { AudioProvider } from '$lib/widgets/audio-player/ui/provider';
	import Snowfall from '$lib/widgets/snowfall/Snowfall.svelte';
	import { Tooltip } from 'bits-ui';
	import { page } from '$app/state';
	import { browser } from '$app/environment';
	import { resolve } from '$app/paths';
	import { pwaInfo } from 'virtual:pwa-info';
	import { offlinePages } from '$lib/features/offline-pages/offline-pages.svelte';
	import { forceOffline } from '$lib/features/client';
	import { createRootLayout } from '$lib/app/root-layout.svelte';
	import ProtectedRouteAuthModal from '$lib/features/auth/ui/ProtectedRouteAuthModal.svelte';
	import { GuideTour } from '$lib/features/guide';
	import type { Snippet } from 'svelte';
	import type { PageData } from './$types';
	import {
		OfflineWarmBanner,
		PlayerBoundaryFallback,
		RouteHeadMeta,
		RouteProgressBar,
		SkipLink,
		UpdateAvailablePrompt,
		isOfflineWarmBannerVisible,
		offlineWarmResumeMode,
		showsAppBreadcrumbs
	} from '$lib/widgets/layout/route-shell-parts';

	let { data, children }: { data: PageData; children: Snippet } = $props();
	const layout = createRootLayout(() => data);
	const themeColor = $derived(layout.themeColor);
	const defaultOg = $derived(layout.defaultOg);
	const defaultOgImage = $derived(layout.defaultOgImage);
	const isNavigating = $derived(layout.isNavigating);
	const offlineWarmAllowed = $derived(layout.offlineWarmAllowed);
	const displayVolume = $derived(layout.displayVolume);
	const displayRate = $derived(layout.displayRate);
	const GlobalPlayer = $derived(layout.GlobalPlayer);
	const updateReady = $derived(layout.updateReady);
	const isUpdating = $derived(layout.isUpdating);
	const GuestDataAdoptionModal = $derived(layout.GuestDataAdoptionModal);
	const ValueChangeOverlay = $derived(layout.ValueChangeOverlay);
	const protectedAuthOpen = $derived(layout.protectedAuthOpen);
	const protectedAuthRedirect = $derived(layout.protectedAuthRedirect);
	const { applyUpdate, dismissUpdate } = layout;

	const showOfflineWarmBanner = $derived(
		isOfflineWarmBannerVisible({
			browser,
			offlineWarmAllowed,
			status: offlinePages.state.status
		})
	);

	function resumeOfflineWarm(): void {
		if (offlineWarmResumeMode(forceOffline.enabled) === 'settings') {
			window.location.assign(resolve('/settings'));
			return;
		}
		offlinePages.resume();
	}
</script>

<RouteHeadMeta
	{themeColor}
	{defaultOg}
	{defaultOgImage}
	ogUrl={page.url.href}
	manifestHref={pwaInfo?.webManifest?.href}
/>

<AudioProvider>
	{#if browser && isNavigating}
		<RouteProgressBar />
	{/if}
	{#if showOfflineWarmBanner}
		<OfflineWarmBanner
			state={offlinePages.state}
			label={offlinePages.label}
			onResume={resumeOfflineWarm}
			onPause={() => offlinePages.pause()}
		/>
	{/if}
	<Tooltip.Provider delayDuration={200}>
		<SkipLink />
		<div class="app-shell flex w-full flex-col lg:flex-row">
			<!-- Navigation (Desktop Collapsible Sidebar + Mobile Header) -->
			<div class="app-navigation-shell contents">
				<AppNavigation />
			</div>

			<!-- Main content area -->
			<div
				class="relative flex min-w-0 flex-1 flex-col bg-no-repeat"
				style="background-image: radial-gradient(circle 800px at 50% -300px, color-mix(in oklch, var(--color-secondary) 100%, transparent) 0%, transparent 100%);"
			>
				<div class="app-breadcrumbs contents">
					{#if showsAppBreadcrumbs(page.url.pathname)}<AppBreadcrumbs />{/if}
				</div>
				<!-- Page Content -->
				<main id="main-content" tabindex="-1" class="page-content-transition min-w-0 flex-1">
					{@render children()}
				</main>
				{#if GlobalPlayer}
					<svelte:boundary>
						<GlobalPlayer />
						{#snippet failed(err, reset)}
							<PlayerBoundaryFallback error={err} {reset} />
						{/snippet}
					</svelte:boundary>
				{/if}
				{#if updateReady}
					<UpdateAvailablePrompt
						updating={isUpdating}
						onApply={applyUpdate}
						onDismiss={dismissUpdate}
					/>
				{/if}
				{#if GuestDataAdoptionModal}<GuestDataAdoptionModal />{/if}
			</div>
		</div>
	</Tooltip.Provider>
</AudioProvider>

{#if browser}
	<Snowfall masterEnabled={Boolean(data.snowfallEnabled)} />
{/if}

{#if ValueChangeOverlay}
	<ValueChangeOverlay supervisedValues={[displayVolume, displayRate]} />
{/if}

{#if protectedAuthOpen && protectedAuthRedirect}
	<ProtectedRouteAuthModal redirectTo={protectedAuthRedirect} onClose={layout.closeProtectedAuth} />
{/if}

<GuideTour />

<style>
	:global(body.broadcast-expanded) .app-navigation-shell,
	:global(body.broadcast-expanded) .app-breadcrumbs {
		display: none;
	}
</style>
