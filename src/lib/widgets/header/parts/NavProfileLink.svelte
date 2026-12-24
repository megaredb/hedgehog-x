<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import * as Avatar from '$lib/shared/ui/avatar';
	import { UserAvatar } from '$lib/shared/ui/common';
	import type { NavUser } from './types';

	let {
		user,
		pending,
		compact = false,
		subscriptionActive = false,
		profileHref,
		authHref,
		onLinkClick
	}: {
		user: NavUser | null;
		pending: boolean;
		compact?: boolean;
		subscriptionActive?: boolean;
		profileHref: string;
		authHref: string;
		onLinkClick: () => void;
	} = $props();

	function handleClick(event: MouseEvent) {
		onLinkClick();
		if (!user) {
			event.preventDefault();
			window.location.assign(authHref);
		}
	}
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#if pending}
	<div
		class="flex min-w-0 flex-1 items-center {compact ? 'justify-center p-1' : 'gap-3 p-1.5'}"
		aria-hidden="true"
	>
		<span class="h-9 w-9 shrink-0 animate-pulse rounded-full bg-muted"></span>
		{#if !compact}
			<span class="flex min-w-0 flex-1 flex-col gap-1.5">
				<span class="h-3.5 w-24 max-w-full animate-pulse rounded bg-muted"></span>
				<span class="h-3 w-16 animate-pulse rounded bg-muted"></span>
			</span>
		{/if}
	</div>
	<span class="sr-only">{strings.common.loading}</span>
{:else}
	<a
		href={user ? profileHref : authHref}
		onclick={handleClick}
		title={user ? user.name : `${strings.common.guest} — ${strings.common.signIn}`}
		class="flex min-w-0 flex-1 items-center rounded-xl text-left transition-colors select-none hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring {compact
			? 'justify-center p-1'
			: 'gap-3 p-1.5'}"
	>
		{#if user}
			<UserAvatar
				src={user.image}
				name={user.name}
				premium={subscriptionActive}
				size={subscriptionActive ? 40 : 36}
				loading="eager"
				fetchpriority="high"
				decorative={!compact}
				title={subscriptionActive ? 'Подписка активна' : undefined}
			/>
			{#if !compact}
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm leading-snug font-semibold text-foreground">
						{user.name}
					</p>
				</div>
			{/if}
		{:else}
			<div class="flex items-center {compact ? 'justify-center' : 'gap-3'}">
				<Avatar.Root class="h-9 w-9 border border-border/80 shadow-sm">
					<Avatar.Image src="/logo.webp" alt={strings.common.guest} />
					<Avatar.Fallback class="bg-primary/5 text-xs font-semibold text-primary"
						>Г</Avatar.Fallback
					>
				</Avatar.Root>
				{#if !compact}
					<div class="min-w-0 flex-1">
						<p class="truncate text-sm leading-snug font-semibold text-foreground">
							{strings.common.guest}
						</p>
						<p class="truncate text-xs leading-normal text-muted-foreground">
							{strings.common.signIn}
						</p>
					</div>
				{/if}
			</div>
		{/if}
	</a>
{/if}
