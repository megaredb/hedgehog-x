<script lang="ts">
	import { Bookmark, Crown, Radio } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { DiscordIcon, TelegramIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';

	export type SubscriptionPerkId = 'telegram' | 'discord' | 'badge' | 'broadcasts' | 'bookmarks';

	interface Props {
		/** Source and badge labels for the «Что даёт подписка» card; guest perks pass none. */
		badges?: Partial<Record<SubscriptionPerkId, string>> | null;
		interactive?: boolean;
	}

	let { badges = null, interactive = false }: Props = $props();

	const cardClass = $derived(
		'grow basis-48 rounded-xl border border-border/50 bg-muted/10 p-4' +
			(interactive ? ' transition hover:border-primary/30' : '')
	);
</script>

<div class={cardClass}>
	{#if badges}
		<div class="flex items-start justify-between gap-3">
			<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
				<TelegramIcon class="h-4 w-4" decorative />
			</div>
			<Badge variant="outline" class="text-xs">{badges.telegram}</Badge>
		</div>
	{:else}
		<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
			<TelegramIcon class="h-4 w-4" decorative />
		</div>
	{/if}
	<p class="mt-3 text-sm font-semibold">{strings.subscription.perkTelegramTitle}</p>
	<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
		{strings.subscription.perkTelegramDesc}
	</p>
</div>

<div class={cardClass}>
	{#if badges}
		<div class="flex items-start justify-between gap-3">
			<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
				<DiscordIcon class="h-4 w-4" decorative />
			</div>
			<Badge variant="outline" class="text-xs">{badges.discord}</Badge>
		</div>
	{:else}
		<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
			<DiscordIcon class="h-4 w-4" decorative />
		</div>
	{/if}
	<p class="mt-3 text-sm font-semibold">{strings.subscription.perkDiscordTitle}</p>
	<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
		{strings.subscription.perkDiscordDesc}
	</p>
</div>

<div class={cardClass}>
	{#if badges}
		<div class="flex items-start justify-between gap-3">
			<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
				<Crown class="h-4 w-4" />
			</div>
			<Badge variant="outline" class="text-xs">{badges.badge}</Badge>
		</div>
	{:else}
		<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
			<Crown class="h-4 w-4" />
		</div>
	{/if}
	<p class="mt-3 text-sm font-semibold">{strings.subscription.perkBadgeTitle}</p>
	<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
		{strings.subscription.perkBadgeDesc}
	</p>
</div>

<div class={cardClass}>
	{#if badges}
		<div class="flex items-start justify-between gap-3">
			<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
				<Radio class="h-4 w-4" />
			</div>
			<Badge variant="outline" class="text-xs">{badges.broadcasts}</Badge>
		</div>
	{:else}
		<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
			<Radio class="h-4 w-4" />
		</div>
	{/if}
	<p class="mt-3 text-sm font-semibold">{strings.subscription.perkBroadcastsTitle}</p>
	<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
		{strings.subscription.perkBroadcastsDesc}
	</p>
</div>

<div class={cardClass}>
	{#if badges}
		<div class="flex items-start justify-between gap-3">
			<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
				<Bookmark class="h-4 w-4" />
			</div>
			<Badge variant="outline" class="text-xs">{badges.bookmarks}</Badge>
		</div>
	{:else}
		<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
			<Bookmark class="h-4 w-4" />
		</div>
	{/if}
	<p class="mt-3 text-sm font-semibold">{strings.subscription.perkBookmarksTitle}</p>
	<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
		{strings.subscription.perkBookmarksDesc}
	</p>
</div>
