<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { Gift } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import type { SubscriptionConfig, SubscriptionCounts } from './users-page';

	let { counts, config }: { counts: SubscriptionCounts; config: SubscriptionConfig } = $props();
</script>

<Card
	class="border-success-500/20 bg-linear-to-br from-success-500/5 via-background to-warning-500/5"
>
	<CardContent class="py-3">
		<div class="flex w-full flex-wrap items-center justify-between gap-3">
			<div class="flex flex-wrap items-center gap-x-5 gap-y-2">
				<div class="flex items-center gap-2 text-sm font-semibold">
					<Gift class="h-4 w-4 text-success-500" />
					{adminStrings.usersSubscriptionsTitle}
				</div>
				<span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
					<span class="h-1.5 w-1.5 rounded-full bg-success-500"></span>
					<strong class="text-foreground">{counts.active}</strong>
					{pluralRu(counts.active, ...adminStrings.usersActiveCountForms)}
				</span>
				<span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
					<span class="h-1.5 w-1.5 rounded-full bg-orange-500"></span>
					<strong class="text-foreground">{counts.boosty}</strong
					>{adminStrings.usersViaBoostySuffix}
				</span>
				<span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
					<span class="h-1.5 w-1.5 rounded-full bg-warning-500"></span>
					<strong class="text-foreground">{counts.expiring}</strong>
					{pluralRu(counts.expiring, ...adminStrings.usersExpiringCountForms)}
				</span>
				<span class="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
					<span class="h-1.5 w-1.5 rounded-full bg-yellow-500"></span>
					<strong class="text-foreground">{counts.lifetime}</strong>
					{pluralRu(counts.lifetime, ...adminStrings.usersLifetimeCountForms)}
				</span>
			</div>
			<div class="flex flex-wrap items-center gap-2 text-xs">
				<span class="text-muted-foreground">{adminStrings.usersSourcesLabel}</span>
				<span
					class={config.telegramConfigured
						? 'text-success-600 dark:text-success-400'
						: 'text-muted-foreground'}
				>
					Telegram
				</span>
				<span
					class={config.discordConfigured
						? 'text-success-600 dark:text-success-400'
						: 'text-muted-foreground'}
				>
					Discord
				</span>
				<Button
					href={resolve('/admin/users/integrations')}
					variant="link"
					size="sm"
					class="h-auto px-1 text-xs"
				>
					{adminStrings.usersConfigureLink}
				</Button>
			</div>
		</div>
	</CardContent>
</Card>
