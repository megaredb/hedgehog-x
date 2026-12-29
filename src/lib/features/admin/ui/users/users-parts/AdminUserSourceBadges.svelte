<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { DiscordIcon, TelegramIcon } from '$lib/shared/ui/brand-icons';
	import { Gift, Infinity as InfinityIcon } from '@lucide/svelte';
	import { expiryLabel, timecodeBadge, type UserSubscription } from './users-page';

	let {
		summary,
		timecodeAccess
	}: {
		summary: UserSubscription | null | undefined;
		timecodeAccess: string | null | undefined;
	} = $props();

	const timecode = $derived(timecodeBadge(timecodeAccess));
</script>

<div class="flex flex-wrap items-center gap-1.5">
	{#if summary?.telegramActive}
		<span
			class="inline-flex items-center gap-1 rounded border border-info-500/25 bg-info-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-info-700 dark:text-info-300"
			><TelegramIcon class="h-3 w-3" decorative />Boosty · Telegram</span
		>
	{/if}
	{#if summary?.discordActive}
		<span
			class="inline-flex items-center gap-1 rounded border border-violet-500/25 bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300"
			><DiscordIcon class="h-3 w-3" decorative />Boosty · Discord</span
		>
	{/if}
	{#if summary?.isLifetime}
		<span
			class="inline-flex items-center gap-1 rounded border border-warning-500/25 bg-warning-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-warning-700 dark:text-warning-300"
			><InfinityIcon class="h-3 w-3" />{adminStrings.usersStatusLifetime}</span
		>
	{:else if summary?.expiresAt}
		<span
			class="inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"
			><Gift class="h-3 w-3" />{adminStrings.usersManualBadge}</span
		>
	{/if}
	{#if !summary?.telegramActive && !summary?.discordActive && !summary?.active}
		<span class="text-[11px] text-muted-foreground">{adminStrings.usersNoSources}</span>
	{/if}
	<span class="text-[11px] text-muted-foreground">{expiryLabel(summary)}</span>
	{#if timecode}
		<span
			class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold {timecode.class}"
			>{timecode.label}</span
		>
	{/if}
</div>
