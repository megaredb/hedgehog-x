<script lang="ts">
	import type { NavGroup } from './types';

	const NAV_GUIDE_IDS: Record<string, string> = {
		'/': 'nav-home',
		'/books': 'nav-catalog',
		'/broadcasts': 'nav-broadcasts',
		'/bookmarks': 'nav-bookmarks',
		'/history': 'nav-history',
		'/downloads': 'nav-downloads',
		'/notifications': 'nav-notifications',
		'/community': 'nav-community',
		'/support': 'nav-support',
		'/donors': 'nav-donors',
		'/about': 'nav-about'
	};

	let {
		groups,
		notificationsHref,
		notificationsCount,
		notificationsBadgeText,
		notificationsAriaLabel,
		compact = false,
		onLinkClick
	}: {
		groups: NavGroup[];
		notificationsHref: string;
		notificationsCount: number;
		notificationsBadgeText: string;
		notificationsAriaLabel: string;
		compact?: boolean;
		onLinkClick: () => void;
	} = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#each groups as group, groupIndex (groupIndex)}
	{#if groupIndex > 0}
		<div class="my-2 border-t border-border/40"></div>
	{/if}
	<ul class="space-y-0.5">
		{#each group.links as link (link.href)}
			{@const Icon = link.icon}
			{@const isNotifications = link.href === notificationsHref}
			<li>
				<a
					href={link.href}
					data-guide={NAV_GUIDE_IDS[link.href]}
					onclick={onLinkClick}
					title={compact ? link.label : undefined}
					aria-label={isNotifications ? notificationsAriaLabel : link.label}
					aria-current={link.active ? 'page' : undefined}
					data-slot={isNotifications ? 'notification-nav-link' : undefined}
					class="group relative flex items-center rounded-lg text-sm font-medium transition-all duration-200 max-sm:min-h-11 {compact
						? 'mx-auto h-10 w-10 justify-center'
						: 'gap-3 px-3 py-2'}
					{link.active
						? 'bg-accent font-semibold text-accent-foreground shadow-sm'
						: 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'}"
				>
					<Icon
						class="h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-105"
					/>
					{#if !compact}
						<span class="truncate">{link.label}</span>
					{/if}
					{#if isNotifications && notificationsCount > 0}
						<span
							data-slot="notification-badge"
							class={compact
								? 'absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-0.5 text-[8px] font-bold text-primary-foreground'
								: 'ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground'}
							>{notificationsBadgeText}</span
						>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
{/each}
