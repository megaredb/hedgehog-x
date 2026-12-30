<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { resolve } from '$app/paths';
	import { EyeOff, Heart, Trophy } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		/** Donors page is visible to the admin only when this preview flag is set. */
		showAdminPreview?: boolean;
	}

	let { showAdminPreview = false }: Props = $props();

	const adminSettingsHref = `${resolve('/admin/site')}?tab=settings`;
</script>

{#if showAdminPreview}
	<div
		class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-500/40 bg-warning-500/10 px-4 py-3 text-xs text-warning-700 dark:text-warning-300"
	>
		<div class="flex items-center gap-2">
			<EyeOff class="h-4 w-4 shrink-0" />
			<span>
				<strong>{strings.donors.adminPreviewPrefix}</strong>
				{strings.donors.adminPreviewText}
			</span>
		</div>
		<a href={adminSettingsHref} class="font-semibold underline">
			{strings.donors.configureVisibility}
		</a>
	</div>
{/if}

<div
	class="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
	data-guide="donors-leaderboard"
>
	<div class="flex items-center gap-3">
		<div
			class="flex h-10 w-10 items-center justify-center rounded-xl bg-warning-500/10 text-warning-500 shadow-sm"
		>
			<Trophy class="h-5 w-5" />
		</div>
		<div>
			<h1 class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
				{strings.donors.heading}
			</h1>
			<p class="text-xs text-muted-foreground sm:text-sm">
				{strings.donors.subtitle}
			</p>
		</div>
	</div>

	<Button href={resolve('/support')} size="sm" class="gap-1.5 self-start sm:self-auto">
		<Heart class="h-4 w-4" />
		<span>{strings.donors.supportProject}</span>
	</Button>
</div>
