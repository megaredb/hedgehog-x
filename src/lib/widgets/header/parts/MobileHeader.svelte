<script lang="ts">
	import type { Snippet } from 'svelte';
	import { tick } from 'svelte';
	import { Menu } from '@lucide/svelte';
	import * as Sheet from '$lib/shared/ui/sheet';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { APP_CHROME_SURFACE_CLASS } from '$lib/shared/lib/scroll-visibility';
	import NavBrand from './NavBrand.svelte';
	import NotificationBellLink from './NotificationBellLink.svelte';
	import { GlobalSearchTrigger } from '$lib/widgets/global-search';
	import type { NavUser } from './types';

	let {
		open = $bindable(false),
		hidden = false,
		elevated = false,
		user,
		notificationsCount,
		notificationsBadgeText,
		notificationsAriaLabel,
		homeHref,
		notificationsHref,
		onSearch,
		children
	}: {
		open?: boolean;
		hidden?: boolean;
		elevated?: boolean;
		user: NavUser | null;
		notificationsCount: number;
		notificationsBadgeText: string;
		notificationsAriaLabel: string;
		homeHref: string;
		notificationsHref: string;
		onSearch: () => void;
		children: Snippet;
	} = $props();

	let menuTriggerEl = $state<HTMLElement | null>(null);

	$effect(() => {
		if (typeof window === 'undefined') return;
		const media = window.matchMedia('(min-width: 1024px)');
		const closeOnDesktop = () => {
			if (media.matches) open = false;
		};
		closeOnDesktop();
		media.addEventListener('change', closeOnDesktop);
		return () => media.removeEventListener('change', closeOnDesktop);
	});
</script>

<header
	data-app-mobile-header
	class="sticky top-0 z-40 flex w-full items-center justify-between border-b px-4 py-3 {APP_CHROME_SURFACE_CLASS} lg:hidden {hidden
		? '-translate-y-full'
		: 'translate-y-0'} {elevated ? 'border-border/40 shadow-sm' : 'border-transparent'}"
	style="padding-top: calc(env(safe-area-inset-top) + 0.75rem); padding-left: calc(1rem + env(safe-area-inset-left)); padding-right: calc(1rem + env(safe-area-inset-right));"
>
	<NavBrand variant="mobile" href={homeHref} />

	<div class="flex items-center gap-1.5">
		<GlobalSearchTrigger variant="mobile" onOpen={onSearch} />
		{#if user}
			<NotificationBellLink
				href={notificationsHref}
				count={notificationsCount}
				badgeText={notificationsBadgeText}
				ariaLabel={notificationsAriaLabel}
			/>
		{/if}
		<Sheet.Root bind:open>
			<Sheet.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						data-guide="mobile-menu-trigger"
						bind:ref={menuTriggerEl}
						variant="ghost"
						size="icon"
						class="text-muted-foreground hover:text-foreground"
					>
						<Menu class="h-5 w-5" />
						<span class="sr-only">{strings.nav.openMenuSr}</span>
					</Button>
				{/snippet}
			</Sheet.Trigger>
			<Sheet.Content
				side="right"
				aria-label={strings.nav.menuAria}
				class="flex h-full w-[min(88vw,340px)] flex-col overflow-hidden bg-background/95 p-6 backdrop-blur-md"
				style="padding-top: calc(env(safe-area-inset-top) + 1.5rem); padding-bottom: calc(env(safe-area-inset-bottom) + 1.5rem);"
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					// WebKit does not focus a button on pointer click, so restore to our own
					// trigger instead of relying on the previously focused element.
					void tick().then(() => menuTriggerEl?.focus({ preventScroll: true }));
				}}
			>
				{@render children()}
			</Sheet.Content>
		</Sheet.Root>
	</div>
</header>
