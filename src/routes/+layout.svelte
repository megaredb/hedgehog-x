<script lang="ts">
	import './layout.css';
	import { AppNavigation } from '$lib/widgets/header';
	import { AppBreadcrumbs } from '$lib/widgets/layout';
	import { AudioProvider } from '$lib/widgets/audio-player/ui/provider';
	import { Tooltip } from 'bits-ui';
	import { Button } from '$lib/shared/ui/button';
	import { Loader2, Pause } from '@lucide/svelte';
	import { page } from '$app/state';
	import { browser } from '$app/environment';
	import { resolve } from '$app/paths';
	import { pwaInfo } from 'virtual:pwa-info';
	import { strings, APP_NAME, pageTitle } from '$lib/shared/constants';
	import { formatCacheBytes, formatEta } from '$lib/shared/lib/utils';
	import { offlinePages } from '$lib/features/offline-pages/offline-pages.svelte';
	import { forceOffline } from '$lib/features/client';
	import { createRootLayout } from '$lib/app/root-layout.svelte';
	import type { Snippet } from 'svelte';
	import type { PageData } from './$types';

	let { data, children }: { data: PageData; children: Snippet } = $props();
	const layout = createRootLayout(() => data);
	const themeColor = $derived(layout.themeColor);
	const defaultOg = $derived(layout.defaultOg);
	const defaultOgImage = $derived(layout.defaultOgImage);
	const isAdminRoute = $derived(layout.isAdminRoute);
	const isNavigating = $derived(layout.isNavigating);
	const offlineWarmAllowed = $derived(layout.offlineWarmAllowed);
	const displayVolume = $derived(layout.displayVolume);
	const displayRate = $derived(layout.displayRate);
	const GlobalPlayer = $derived(layout.GlobalPlayer);
	const updateReady = $derived(layout.updateReady);
	const isUpdating = $derived(layout.isUpdating);
	const GuestDataAdoptionModal = $derived(layout.GuestDataAdoptionModal);
	const ValueChangeOverlay = $derived(layout.ValueChangeOverlay);
	const { applyUpdate, dismissUpdate } = layout;
</script>

<svelte:head>
	<meta name="theme-color" content={themeColor} />
	{#if defaultOg}
		<meta property="og:site_name" content={APP_NAME} />
		<meta property="og:type" content="website" />
		<meta property="og:title" content={pageTitle(strings.layout.ogTitle)} />
		<meta property="og:description" content={strings.layout.ogDescription} />
		<meta property="og:image" content={defaultOgImage} />
		<meta property="og:url" content={page.url.href} />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content={pageTitle(strings.layout.ogTitle)} />
		<meta name="twitter:description" content={strings.layout.ogDescription} />
		<meta name="twitter:image" content={defaultOgImage} />
	{/if}
	{#if pwaInfo?.webManifest?.href}
		<link rel="manifest" href={pwaInfo.webManifest.href} />
	{/if}
</svelte:head>

{#if page.url.pathname === '/dev/ui-board' || page.url.pathname.startsWith('/dev/ui-board/')}
	<Tooltip.Provider delayDuration={200}>
		{@render children()}
	</Tooltip.Provider>
{:else}
	<AudioProvider>
		{#if browser && isNavigating}
			<div
				class="pointer-events-none fixed inset-x-0 top-0 z-200 h-0.5 overflow-hidden bg-primary/15"
			>
				<div
					class="h-full w-1/3 animate-[route-progress_1.2s_ease-in-out_infinite] bg-primary"
				></div>
			</div>
		{/if}
		{#if browser && (offlinePages.state.status === 'running' || (offlineWarmAllowed && offlinePages.state.status === 'paused'))}
			<div
				class="pointer-events-none fixed top-[calc(env(safe-area-inset-top)+4.5rem)] left-1/2 z-110 w-[min(92vw,26rem)] -translate-x-1/2 rounded-xl border border-border/70 bg-background/95 px-4 py-3 shadow-lg backdrop-blur-md"
				role="status"
				aria-live="polite"
			>
				<div class="mb-2 flex items-start justify-between gap-3 text-xs">
					<div class="min-w-0">
						<p class="truncate font-semibold">{strings.layout.offlineSavingTitle}</p>
						<p class="truncate text-[11px] text-muted-foreground">
							{offlinePages.state.paused ? strings.layout.offlineSavingPaused : offlinePages.label}
						</p>
					</div>
					<div class="pointer-events-auto -mt-1 -mr-1 flex shrink-0 items-center gap-1">
						{#if offlinePages.state.paused}
							<button
								type="button"
								class="rounded-full bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary/90"
								onclick={() => {
									if (forceOffline.enabled) {
										window.location.assign(resolve('/settings'));
										return;
									}
									offlinePages.resume();
								}}
							>
								{strings.layout.offlineSavingResume}
							</button>
						{/if}
						<button
							type="button"
							class="flex h-8 w-8 items-center justify-center rounded-full text-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
							onclick={() => offlinePages.pause()}
							aria-label={strings.layout.offlineSavingPauseAria}
							><Pause class="h-4 w-4" aria-hidden="true" /></button
						>
					</div>
				</div>
				<div class="h-1.5 overflow-hidden rounded-full bg-muted">
					<div
						class="h-full rounded-full bg-primary transition-[width] duration-300"
						style="width: {Math.min(
							100,
							offlinePages.state.bytesTotal
								? (offlinePages.state.bytesDone / offlinePages.state.bytesTotal) * 100
								: offlinePages.state.total
									? (offlinePages.state.completed / offlinePages.state.total) * 100
									: 0
						)}%"
					></div>
				</div>
				<div
					class="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground"
				>
					<span
						>{strings.layout.offlineSavingObjects(
							offlinePages.state.completed,
							offlinePages.state.total
						)}</span
					>
					<span
						>{formatCacheBytes(offlinePages.state.bytesDone)} / {formatCacheBytes(
							offlinePages.state.bytesTotal
						)}</span
					>
					<span>{formatEta(offlinePages.state.etaSeconds)}</span>
				</div>
				<p class="mt-1 text-[10px] text-muted-foreground">
					{strings.layout.offlineSavingContinuePrefix}
					<a class="pointer-events-auto underline underline-offset-2" href={resolve('/settings')}
						>{strings.layout.offlineSavingContinueLink}</a
					>.
				</p>
			</div>
		{/if}
		<Tooltip.Provider delayDuration={200}>
			<a class="skip-link" href="#main-content">{strings.layout.skipToContent}</a>
			<div class="app-shell flex w-full flex-col lg:flex-row">
				<!-- Navigation (Desktop Collapsible Sidebar + Mobile Header) -->
				<div class="app-navigation-shell {isAdminRoute ? 'admin-mobile-chrome' : ''} contents">
					<AppNavigation />
				</div>

				<!-- Main content area -->
				<div
					class="relative flex min-w-0 flex-1 flex-col bg-no-repeat"
					style="background-image: radial-gradient(circle 800px at 50% -300px, color-mix(in oklch, var(--color-secondary) 100%, transparent) 0%, transparent 100%);"
				>
					<div class="app-breadcrumbs {isAdminRoute ? 'admin-mobile-chrome' : ''} contents">
						{#if !page.url.pathname.startsWith('/broadcasts/')}<AppBreadcrumbs />{/if}
					</div>
					<!-- Page Content -->
					<main id="main-content" tabindex="-1" class="page-content-transition min-w-0 flex-1">
						{@render children()}
					</main>
					{#if GlobalPlayer}
						<svelte:boundary>
							<GlobalPlayer />
							{#snippet failed(err, reset)}
								<div
									class="fixed inset-x-3 bottom-3 z-50 flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-background/95 px-4 py-2.5 text-xs shadow-lg backdrop-blur"
									role="alert"
									title={err instanceof Error ? err.message : undefined}
								>
									<span>Произошла ошибка аудиоплеера.</span>
									<Button size="sm" variant="outline" onclick={reset}>Перезапустить</Button>
								</div>
							{/snippet}
						</svelte:boundary>
					{/if}
					{#if updateReady}
						<div
							class="fixed right-3 bottom-20 z-120 flex max-w-[min(92vw,360px)] items-start gap-3 rounded-xl border border-border bg-background/95 p-3 shadow-lg backdrop-blur"
							role="status"
							aria-busy={isUpdating}
						>
							<div class="min-w-0 flex-1">
								<p class="text-sm font-medium">{strings.layout.updateAvailableTitle}</p>
								<p class="mt-0.5 text-xs text-muted-foreground">
									{isUpdating
										? strings.layout.updateApplyingDesc
										: strings.layout.updateAvailableDesc}
								</p>
							</div>
							<Button size="sm" disabled={isUpdating} onclick={applyUpdate}>
								{#if isUpdating}
									<Loader2 class="mr-1.5 h-3.5 w-3.5 animate-spin" />
									{strings.layout.updateApplyingBtn}
								{:else}
									{strings.layout.updateAvailableBtn}
								{/if}
							</Button>
							{#if !isUpdating}
								<button
									type="button"
									class="text-muted-foreground hover:text-foreground"
									aria-label={strings.layout.remindLaterAria}
									onclick={dismissUpdate}>×</button
								>
							{/if}
						</div>
					{/if}
					{#if GuestDataAdoptionModal}<GuestDataAdoptionModal />{/if}
				</div>
			</div>
		</Tooltip.Provider>
	</AudioProvider>

	{#if ValueChangeOverlay}
		<ValueChangeOverlay supervisedValues={[displayVolume, displayRate]} />
	{/if}
{/if}

<style>
	:global(body.broadcast-expanded) .app-navigation-shell,
	:global(body.broadcast-expanded) .app-breadcrumbs {
		display: none;
	}

	@media (max-width: 1023px) {
		:global(.admin-mobile-chrome) {
			display: none !important;
		}
	}
</style>
