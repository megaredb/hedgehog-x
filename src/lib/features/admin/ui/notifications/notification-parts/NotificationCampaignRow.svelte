<script lang="ts">
	import { enhance } from '$app/forms';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Trash2 } from '@lucide/svelte';
	import type { NotificationCampaignRow as CampaignRow } from '$lib/server/notifications';
	import { campaignReadPercent, formatNotificationCampaignDate } from './notifications';

	let { campaign }: { campaign: CampaignRow } = $props();
</script>

<div class="flex flex-wrap items-center gap-3 px-4 py-3.5">
	<div class="min-w-0 flex-1">
		<div class="flex flex-wrap items-center gap-2">
			<Badge variant="outline">{campaign.kindLabel}</Badge>
			<span class="text-[11px] text-muted-foreground tabular-nums">
				{formatNotificationCampaignDate(campaign.createdAt)}
			</span>
		</div>
		<p class="mt-1 truncate text-sm font-medium">{campaign.title}</p>
		{#if campaign.body}
			<p class="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{campaign.body}</p>
		{/if}
	</div>
	<div class="w-36 shrink-0">
		<div class="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
			<span>Прочитано</span>
			<span class="tabular-nums">{campaign.read} / {campaign.total}</span>
		</div>
		<div class="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
			<div
				class="h-full rounded-full bg-primary"
				style="width: {campaignReadPercent(campaign.read, campaign.total)}%"
			></div>
		</div>
	</div>
	<form method="POST" action="?/deleteCampaign" use:enhance>
		<input type="hidden" name="dedupeKey" value={campaign.dedupeKey} />
		<Button
			type="submit"
			size="icon"
			variant="ghost"
			class="text-muted-foreground hover:text-destructive"
			aria-label="Удалить рассылку"
			title="Удалить рассылку и попытаться удалить её сообщения Telegram"
		>
			<Trash2 class="h-4 w-4" />
		</Button>
	</form>
</div>
