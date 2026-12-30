<script lang="ts">
	import {
		ChevronDown,
		Compass,
		Ellipsis,
		MessageSquare,
		Moon,
		Settings,
		Sun
	} from '@lucide/svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';
	import SyncStatusBadge from './SyncStatusBadge.svelte';
	import { themeToggleMeta } from './nav-model';
	import type { SyncBadgeModel, ThemeResolved } from './types';

	let {
		compact = false,
		open = $bindable(false),
		settingsHref,
		feedbackHref,
		settingsActive,
		theme,
		isOnline,
		sync,
		syncVisible,
		guideVisible,
		onStartGuide,
		onToggleTheme,
		onLinkClick
	}: {
		compact?: boolean;
		open?: boolean;
		settingsHref: string;
		feedbackHref: string;
		settingsActive: boolean;
		theme: ThemeResolved;
		isOnline: boolean;
		sync: SyncBadgeModel;
		/** session.user && sync.show — mirrors the old inline condition. */
		syncVisible: boolean;
		guideVisible: boolean;
		onStartGuide: () => void;
		onToggleTheme: () => void;
		onLinkClick: () => void;
	} = $props();

	const themeMeta = $derived(themeToggleMeta(theme));
	const settingsAriaLabel = $derived(
		sync.show && sync.count > 0 ? `${strings.nav.settings} ${sync.count}` : strings.nav.settings
	);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#if compact}
	<button
		type="button"
		data-guide="nav-more"
		onclick={() => (open = !open)}
		aria-expanded={open}
		title={strings.nav.more}
		aria-label={strings.nav.more}
		class="mx-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted/40 hover:text-foreground {open
			? 'bg-muted/50 text-foreground'
			: ''}"
	>
		<Ellipsis class="h-4.5 w-4.5" />
	</button>
{:else}
	<button
		type="button"
		data-guide="nav-more"
		class="flex w-full shrink-0 items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted/40 hover:text-foreground max-sm:min-h-11"
		aria-expanded={open}
		onclick={() => (open = !open)}
	>
		<span>{strings.nav.more}</span>
		<ChevronDown class="h-4 w-4 transition-transform duration-200 {open ? 'rotate-180' : ''}" />
	</button>
{/if}

{#if open}
	<ul class="space-y-0.5">
		<li>
			<a
				href={settingsHref}
				data-guide="nav-settings"
				onclick={onLinkClick}
				title={compact ? strings.nav.settings : undefined}
				aria-label={settingsAriaLabel}
				class="group flex items-center rounded-lg text-sm font-medium transition-all duration-200 max-sm:min-h-11 {compact
					? 'mx-auto h-10 w-10 justify-center'
					: 'gap-3 px-3 py-2'}
				{settingsActive
					? 'bg-accent font-semibold text-accent-foreground shadow-sm'
					: 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'}"
			>
				<Settings
					class="h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-105"
				/>
				{#if !compact}
					<span class="truncate">{strings.nav.settings}</span>
				{/if}
				{#if syncVisible}
					<SyncStatusBadge
						variant="inline"
						status={sync.status}
						isSyncing={sync.isSyncing}
						count={sync.count}
					/>
				{/if}
			</a>
		</li>
		{#if guideVisible}
			<li>
				<button
					type="button"
					aria-label={strings.guide.menuLabel}
					title={compact ? strings.guide.menuLabel : undefined}
					onclick={() => {
						onStartGuide();
						open = false;
						onLinkClick();
					}}
					class="group flex w-full items-center rounded-lg text-left text-sm font-medium text-muted-foreground transition-all duration-200 hover:bg-muted/40 hover:text-foreground max-sm:min-h-11 {compact
						? 'mx-auto h-10 w-10 justify-center'
						: 'gap-3 px-3 py-2'}"
				>
					<Compass
						class="h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-105"
					/>
					{#if !compact}
						<span class="truncate">{strings.guide.menuLabel}</span>
					{/if}
				</button>
			</li>
		{/if}
		<li>
			{#if compact}
				<button
					type="button"
					onclick={onToggleTheme}
					title={themeMeta.title}
					aria-label={themeMeta.ariaLabel}
					class="mx-auto flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted/40 hover:text-foreground"
				>
					{#if theme === 'dark'}
						<Sun class="h-4.5 w-4.5" />
					{:else}
						<Moon class="h-4.5 w-4.5" />
					{/if}
				</button>
			{:else}
				<div
					class="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground"
				>
					<span class="flex items-center gap-3"
						><Moon class="h-4.5 w-4.5" />{strings.nav.darkTheme}</span
					>
					<Switch
						checked={theme === 'dark'}
						onCheckedChange={(checked) => {
							const target = checked ? 'dark' : 'light';
							if (theme !== target) onToggleTheme();
						}}
						aria-label={strings.nav.darkTheme}
					/>
				</div>
			{/if}
		</li>
		<li>
			{#if isOnline}
				<a
					href={feedbackHref}
					data-guide="nav-feedback"
					onclick={onLinkClick}
					title={compact ? strings.nav.feedback : undefined}
					aria-label={strings.nav.feedback}
					class="group flex items-center rounded-lg text-sm font-medium text-muted-foreground transition-all duration-200 hover:bg-muted/40 hover:text-foreground max-sm:min-h-11 {compact
						? 'mx-auto h-10 w-10 justify-center'
						: 'gap-3 px-3 py-2'}"
				>
					<MessageSquare
						class="h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-105"
					/>
					{#if !compact}
						<span class="truncate">{strings.nav.feedback}</span>
					{/if}
				</a>
			{:else}
				<span
					data-guide="nav-feedback"
					title={strings.nav.feedbackOfflineTitle}
					aria-label={strings.nav.feedbackOfflineAria}
					aria-disabled="true"
					class="group flex cursor-not-allowed items-center rounded-lg text-sm font-medium text-muted-foreground/45 {compact
						? 'mx-auto h-10 w-10 justify-center'
						: 'gap-3 px-3 py-2'}"
				>
					<MessageSquare class="h-4.5 w-4.5 shrink-0" />
					{#if !compact}
						<span class="truncate">{strings.nav.feedback}</span>
					{/if}
				</span>
			{/if}
		</li>
	</ul>
{/if}
