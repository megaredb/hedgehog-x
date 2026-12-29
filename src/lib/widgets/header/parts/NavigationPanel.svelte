<script lang="ts">
	import NavBrand from './NavBrand.svelte';
	import NavProfileLink from './NavProfileLink.svelte';
	import NavLinks from './NavLinks.svelte';
	import NavPremiumLink from './NavPremiumLink.svelte';
	import NavMore from './NavMore.svelte';
	import NavBroadcastCard from './NavBroadcastCard.svelte';
	import NavAdminLink from './NavAdminLink.svelte';
	import NavLogoutButton from './NavLogoutButton.svelte';
	import { GlobalSearchTrigger } from '$lib/widgets/global-search';
	import type { NavigationPanelModel } from './types';

	let {
		showBrand,
		compact,
		onLinkClick,
		...panel
	}: NavigationPanelModel & {
		showBrand: boolean;
		compact: boolean;
		onLinkClick: () => void;
	} = $props();
</script>

{#if !showBrand}
	<div class="mb-4 flex shrink-0 items-center gap-1 border-b border-border/40 pr-12 pb-4">
		<NavProfileLink
			user={panel.user}
			pending={panel.sessionPending}
			compact={false}
			subscriptionActive={panel.subscriptionActive}
			subscriptionLifetime={panel.subscriptionLifetime}
			profileHref={panel.profileHref}
			{onLinkClick}
		/>
	</div>
{/if}

{#if showBrand}
	<NavBrand href={panel.homeHref} {compact} {onLinkClick} />
	<div class="mb-3 shrink-0">
		<GlobalSearchTrigger onOpen={panel.onSearch} collapsed={compact} />
	</div>
{/if}

<nav
	class="sidebar-nav-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto {compact
		? 'sidebar-nav-compact pr-0'
		: 'pr-0.5'}"
>
	<div class="flex shrink-0 flex-col gap-1">
		<NavLinks
			groups={panel.groups}
			notificationsHref={panel.notificationsHref}
			notificationsCount={panel.notificationsCount}
			notificationsBadgeText={panel.notificationsBadgeText}
			notificationsAriaLabel={panel.notificationsAriaLabel}
			{compact}
			{onLinkClick}
		/>

		<!-- Dedicated Subscription & Settings section -->
		<div class="my-2 border-t border-border/40"></div>

		{#if panel.sessionPending}
			{#if compact}
				<div
					class="mx-auto mb-1 h-10 w-10 shrink-0 animate-pulse rounded-xl bg-muted/70"
					aria-hidden="true"
				></div>
			{:else}
				<div
					class="mb-1.5 h-9 w-full shrink-0 animate-pulse rounded-lg bg-muted/70"
					aria-hidden="true"
				></div>
			{/if}
		{:else}
			<NavPremiumLink
				href={panel.subscriptionHref}
				{compact}
				subscriptionActive={panel.subscriptionActive}
				subscriptionLifetime={panel.subscriptionLifetime}
				premiumUntil={panel.premiumUntil}
				{onLinkClick}
			/>
		{/if}

		<NavMore
			{compact}
			settingsHref={panel.settingsHref}
			feedbackHref={panel.feedbackHref}
			settingsActive={panel.settingsActive}
			theme={panel.theme}
			isOnline={panel.isOnline}
			sync={panel.sync}
			syncVisible={Boolean(panel.user) && panel.sync.show}
			onToggleTheme={panel.onToggleTheme}
			guideVisible={panel.guideVisible}
			onStartGuide={panel.onStartGuide}
			{onLinkClick}
		/>

		{#if panel.scheduledBroadcast}
			<NavBroadcastCard
				broadcast={panel.scheduledBroadcast}
				kind="scheduled"
				href={panel.scheduledBroadcastHref}
				{compact}
				scheduledAtLabel={panel.scheduledAtLabel}
				{onLinkClick}
			/>
		{/if}

		{#if panel.liveBroadcast}
			<NavBroadcastCard
				broadcast={panel.liveBroadcast}
				kind="live"
				href={panel.liveBroadcastHref}
				{compact}
				{onLinkClick}
			/>
		{/if}

		{#if panel.showAdmin}
			<NavAdminLink href={panel.adminHref} active={panel.adminActive} {compact} {onLinkClick} />
		{/if}
	</div>
</nav>

{#if showBrand}
	<div
		class="mt-3 flex shrink-0 border-t border-border/40 pt-3 {compact
			? 'flex-col items-center gap-1.5'
			: 'items-center gap-1'}"
	>
		<NavProfileLink
			user={panel.user}
			pending={panel.sessionPending}
			{compact}
			subscriptionActive={panel.subscriptionActive}
			subscriptionLifetime={panel.subscriptionLifetime}
			profileHref={panel.profileHref}
			{onLinkClick}
		/>
		{#if panel.user}
			<NavLogoutButton variant="icon" onLogout={panel.onLogout} />
		{/if}
	</div>
{:else if panel.user}
	<div class="mt-4 shrink-0 border-t border-border/40 pt-4">
		<NavLogoutButton variant="full" onLogout={panel.onLogout} />
	</div>
{/if}

<style>
	.sidebar-nav-scroll {
		scrollbar-gutter: stable;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: transparent transparent;
	}

	.sidebar-nav-scroll:hover {
		scrollbar-color: color-mix(in oklch, var(--color-muted-foreground) 30%, transparent) transparent;
	}

	.sidebar-nav-compact {
		scrollbar-gutter: auto;
		scrollbar-width: none;
	}

	.sidebar-nav-compact::-webkit-scrollbar {
		display: none;
	}

	@supports not (scrollbar-color: auto) {
		.sidebar-nav-scroll::-webkit-scrollbar {
			width: 4px;
		}

		.sidebar-nav-scroll::-webkit-scrollbar-track {
			background: transparent;
		}

		.sidebar-nav-scroll::-webkit-scrollbar-thumb {
			border-radius: 9999px;
			background-color: transparent;
		}

		.sidebar-nav-scroll:hover::-webkit-scrollbar-thumb {
			background-color: color-mix(in oklch, var(--color-muted-foreground) 30%, transparent);
		}
	}
</style>
