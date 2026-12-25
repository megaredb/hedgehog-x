<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { resolve } from '$app/paths';
	import {
		ArrowUpDown,
		Bell,
		ChevronLeft,
		Globe,
		HardDrive,
		SlidersHorizontal,
		UserRound,
		type LucideIcon
	} from '@lucide/svelte';
	import { UserAvatar } from '$lib/shared/ui/common';
	import {
		SETTINGS_SECTIONS,
		settingsSectionQuery,
		type SettingsSection
	} from './settingsSections';

	interface Props {
		activeSection: SettingsSection;
		hasUser: boolean;
		userName: string;
		userId: string | null;
		userAvatar: string | null;
		premium: boolean;
	}

	let { activeSection, hasUser, userName, userId, userAvatar, premium }: Props = $props();

	const SECTION_ICONS: Record<SettingsSection, LucideIcon> = {
		audio: SlidersHorizontal,
		network: Globe,
		storage: HardDrive,
		sync: ArrowUpDown,
		notifications: Bell
	};
</script>

<aside class="min-w-0 space-y-3 lg:sticky lg:top-24">
	<a
		href={resolve('/profile')}
		class="inline-flex items-center gap-1.5 px-1 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
	>
		<ChevronLeft class="h-4 w-4" />
		{userName}
	</a>
	<Card class="flex-row items-center gap-3 p-3">
		{#if hasUser}
			<UserAvatar src={userAvatar} name={userName} {premium} size={48} decorative />
		{:else}
			<div
				class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
			>
				<UserRound class="h-6 w-6" />
			</div>
		{/if}
		<div class="min-w-0">
			<p class="truncate text-sm font-semibold">{userName}</p>
			<p class="truncate text-xs text-muted-foreground">{userId ?? 'Гостевой режим'}</p>
		</div>
	</Card>

	<!-- eslint-disable svelte/no-navigation-without-resolve -- query section builds resolved settings URL -->
	<nav
		class="grid grid-cols-2 gap-1 pb-1 lg:flex lg:flex-col lg:pb-0"
		aria-label="Разделы настроек"
	>
		<a
			href={resolve('/profile')}
			class="flex min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 text-muted-foreground transition hover:bg-muted/50 hover:text-foreground sm:gap-3 sm:px-3 lg:w-full"
		>
			<span
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted/50 sm:h-9 sm:w-9"
			>
				<UserRound class="h-4 w-4" />
			</span>
			<span class="min-w-0 text-left">
				<span class="block text-sm font-medium break-words">Профиль</span>
				<span class="hidden text-xs text-muted-foreground lg:block"> Имя, аватар и аккаунт </span>
			</span>
		</a>
		{#each SETTINGS_SECTIONS as section (section.id)}
			{@const Icon = SECTION_ICONS[section.id]}
			<a
				href={resolve('/settings') + settingsSectionQuery(section.id)}
				aria-current={activeSection === section.id ? 'page' : undefined}
				class="flex min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 transition sm:gap-3 sm:px-3 lg:w-full {activeSection ===
				section.id
					? 'bg-muted text-foreground shadow-xs'
					: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'}"
			>
				<span
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 {activeSection ===
					section.id
						? 'bg-primary/15 text-primary'
						: 'bg-muted/50'}"
				>
					<Icon class="h-4 w-4" />
				</span>
				<span class="min-w-0 text-left">
					<span class="block text-sm font-medium break-words">{section.label}</span>
					<span class="hidden text-xs text-muted-foreground lg:block">
						{section.description}
					</span>
				</span>
			</a>
		{/each}
	</nav>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</aside>
