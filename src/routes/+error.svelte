<script lang="ts">
	import { browser } from '$app/environment';
	import { pageTitle } from '$lib/constants/brand';
	import { strings } from '$lib/constants/strings';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { OFFLINE_DATA_ERROR_MESSAGE } from '$lib/client/page-cache';
	import { forceOffline } from '$lib/client/force-offline.svelte';
	import { WifiOff } from '@lucide/svelte';

	const isOfflineError = $derived(
		Boolean(page.error?.offline) ||
			page.error?.message === OFFLINE_DATA_ERROR_MESSAGE ||
			(page.status === 503 && browser && (!navigator.onLine || forceOffline.enabled))
	);
</script>

<svelte:head>
	<title
		>{pageTitle(
			isOfflineError
				? strings.errors.offlineTitle
				: page.status === 404
					? strings.errors.notFoundTitle
					: String(page.status)
		)}</title
	>
</svelte:head>

<div
	class="layout-content flex min-h-[60vh] flex-col items-center justify-center py-16 text-center"
>
	{#if isOfflineError}
		<div
			class="mb-4 flex size-14 items-center justify-center rounded-2xl border border-border/60 bg-muted/50 text-muted-foreground"
			aria-hidden="true"
		>
			<WifiOff class="size-7" />
		</div>
		<p class="text-sm font-semibold tracking-widest text-muted-foreground">
			{strings.errors.offlineBadge}
		</p>
		<h1 class="mt-3 text-3xl font-bold tracking-tight">
			{strings.errors.offlineTitle}
		</h1>
		<p class="mt-3 max-w-md text-muted-foreground">
			{strings.errors.offlineDescription}
		</p>
		<div class="mt-6 flex flex-wrap items-center justify-center gap-3">
			<button
				type="button"
				onclick={() => window.history.back()}
				class="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
			>
				{strings.errors.offlineBack}
			</button>
			<a
				href={resolve('/settings')}
				class="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
			>
				{strings.errors.offlineOpenSettings}
			</a>
			<a
				href={resolve('/')}
				class="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
			>
				{strings.common.backToHome}
			</a>
		</div>
	{:else}
		<p class="text-sm font-semibold tracking-widest text-muted-foreground">
			{strings.errors.codePrefix}
			{page.status}
		</p>
		<h1 class="mt-3 text-3xl font-bold tracking-tight">
			{page.status === 404 ? strings.errors.notFoundTitle : strings.errors.genericTitle}
		</h1>
		<p class="mt-3 max-w-md text-muted-foreground">
			{page.status === 404 &&
			(!page.error?.message ||
				page.error.message === 'Not Found' ||
				page.error.message === strings.errors.notFoundTitle ||
				page.error.message === 'Внутренняя ошибка сервера')
				? strings.errors.notFoundDescription
				: (page.error?.message ?? strings.errors.genericDescription)}
		</p>
		<a
			href={resolve('/')}
			class="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
		>
			{strings.common.backToHome}
		</a>
	{/if}
</div>
