<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { TelegramIcon } from '$lib/shared/ui/brand-icons';
	import { enhance } from '$app/forms';
	import { Settings2 } from '@lucide/svelte';
	import type { TelegramStatus } from '$lib/server/integrations/status';
	import AdminIntegrationField from './AdminIntegrationField.svelte';
	import AdminIntegrationNotice from './AdminIntegrationNotice.svelte';
	import AdminIntegrationRefreshButton from './AdminIntegrationRefreshButton.svelte';
	import {
		telegramBadgeLabel,
		telegramBotLabel,
		telegramChatIdLabel,
		telegramChatLabel,
		telegramPendingUpdates,
		telegramWebhookLabel,
		type IntegrationsConfig
	} from './admin-user-integrations';

	let {
		config,
		telegram,
		loading,
		onRefresh
	}: {
		config: IntegrationsConfig;
		telegram: TelegramStatus;
		loading: boolean;
		onRefresh: () => void;
	} = $props();
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<span
				class="flex h-8 w-8 items-center justify-center rounded-lg bg-info-500/10 text-info-600 dark:text-info-400"
				><TelegramIcon class="h-4 w-4" decorative /></span
			>
			Telegram
			<Badge
				variant={config.telegramConfigured ? 'default' : 'outline'}
				class="ml-auto text-[10px]"
			>
				{telegramBadgeLabel(config, telegram, loading)}
			</Badge>
		</CardTitle>
	</CardHeader>
	<CardContent class="space-y-3 text-sm">
		<dl class="space-y-2">
			<AdminIntegrationField label={adminStrings.integrationsBotLabel}
				>{telegramBotLabel(telegram)}</AdminIntegrationField
			>
			<AdminIntegrationField label={adminStrings.integrationsGroupLabel}
				>{telegramChatLabel(telegram)}</AdminIntegrationField
			>
			<AdminIntegrationField label="Chat ID"
				><span class="font-mono text-xs">{telegramChatIdLabel(telegram)}</span
				></AdminIntegrationField
			>
			<AdminIntegrationField label={adminStrings.integrationsWebhookLabel}
				>{telegramWebhookLabel(telegram)}</AdminIntegrationField
			>
			<AdminIntegrationField label={adminStrings.integrationsPendingUpdates}
				>{telegramPendingUpdates(telegram)}</AdminIntegrationField
			>
		</dl>
		{#if telegram.webhook?.lastError}
			<AdminIntegrationNotice>{telegram.webhook.lastError}</AdminIntegrationNotice>
		{/if}
		{#if telegram.error}
			<AdminIntegrationNotice>{telegram.error}</AdminIntegrationNotice>
		{/if}
		<div class="flex flex-wrap gap-2 border-t pt-3">
			<AdminIntegrationRefreshButton {loading} onclick={onRefresh} />
			<form method="POST" action="?/setWebhook" use:enhance>
				<Button type="submit" size="sm" variant="outline" class="gap-1"
					><Settings2 class="h-3.5 w-3.5" />{adminStrings.integrationsSetWebhookBtn}</Button
				>
			</form>
		</div>
	</CardContent>
</Card>
