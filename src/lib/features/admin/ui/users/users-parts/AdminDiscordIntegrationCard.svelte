<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { DiscordIcon } from '$lib/shared/ui/brand-icons';
	import type { DiscordStatus } from '$lib/server/integrations/status';
	import AdminIntegrationField from './AdminIntegrationField.svelte';
	import AdminIntegrationNotice from './AdminIntegrationNotice.svelte';
	import AdminIntegrationRefreshButton from './AdminIntegrationRefreshButton.svelte';
	import {
		discordBadgeLabel,
		discordBotLabel,
		discordModeLabel,
		discordRolesLabel,
		discordServerLabel,
		type IntegrationsConfig
	} from './admin-user-integrations';

	let {
		config,
		discord,
		loading,
		onRefresh
	}: {
		config: IntegrationsConfig;
		discord: DiscordStatus;
		loading: boolean;
		onRefresh: () => void;
	} = $props();
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<span
				class="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400"
				><DiscordIcon class="h-4 w-4" decorative /></span
			>
			Discord
			<Badge variant={discord.configured ? 'default' : 'outline'} class="ml-auto text-[10px]">
				{discordBadgeLabel(discord, loading)}
			</Badge>
		</CardTitle>
	</CardHeader>
	<CardContent class="space-y-3 text-sm">
		<dl class="space-y-2">
			<AdminIntegrationField label={adminStrings.integrationsModeLabel}
				>{discordModeLabel(discord.mode)}</AdminIntegrationField
			>
			<AdminIntegrationField label={adminStrings.integrationsServerLabel}
				>{discordServerLabel(discord, config.discordGuildConfigured)}</AdminIntegrationField
			>
			<AdminIntegrationField label={adminStrings.integrationsRolesLabel}
				>{discordRolesLabel(discord, config.discordGuildConfigured)}</AdminIntegrationField
			>
			<AdminIntegrationField label={adminStrings.integrationsBotLabel}
				>{discordBotLabel(discord)}</AdminIntegrationField
			>
		</dl>
		{#if discord.oauthCheck}
			<div class="rounded-md border bg-muted/40 p-2 text-xs text-muted-foreground">
				{discord.oauthCheck}
			</div>
		{/if}
		{#if discord.error}
			<AdminIntegrationNotice>{discord.error}</AdminIntegrationNotice>
		{/if}
		<div class="flex flex-wrap gap-2 border-t pt-3">
			<AdminIntegrationRefreshButton {loading} onclick={onRefresh} />
		</div>
	</CardContent>
</Card>
