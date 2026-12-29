import { adminStrings } from '$lib/shared/constants';
import type { DiscordStatus, TelegramStatus } from '$lib/server/integrations/status';
import type { AdminUserIntegrationsPageData } from '$lib/server/admin-user-integrations-page';

export type IntegrationsConfig = AdminUserIntegrationsPageData['config'];
export type IntegrationStatusPayload = { telegram: TelegramStatus; discord: DiscordStatus };

export const INTEGRATION_STATUS_URL = '/api/admin/integrations';
export const INTEGRATION_STATUS_TIMEOUT_MS = 15_000;

export function telegramBadgeLabel(
	config: Pick<IntegrationsConfig, 'telegramConfigured'>,
	telegram: TelegramStatus,
	loading: boolean
): string {
	if (loading) return adminStrings.integrationsCheckingBadge;
	if (!config.telegramConfigured) return adminStrings.integrationsNotConfigured;
	return telegram.error
		? adminStrings.integrationsConfiguredError
		: adminStrings.integrationsConfigured;
}

export function discordBadgeLabel(discord: DiscordStatus, loading: boolean): string {
	if (loading) return adminStrings.integrationsCheckingBadge;
	if (!discord.configured) return adminStrings.integrationsNotConfigured;
	return discord.mode === 'bot' ? adminStrings.integrationsDiscordModeBot : 'OAuth';
}

export function discordModeLabel(mode: DiscordStatus['mode']): string {
	if (mode === 'bot') return adminStrings.integrationsDiscordModeBot;
	if (mode === 'oauth') return adminStrings.integrationsDiscordModeOAuth;
	return '—';
}

export function telegramBotLabel(telegram: TelegramStatus): string {
	return telegram.bot ? '@' + telegram.bot.username : '—';
}

export function telegramChatLabel(telegram: TelegramStatus): string {
	return telegram.chat?.title ?? '—';
}

export function telegramChatIdLabel(telegram: TelegramStatus): string | number {
	return telegram.chat?.id ?? '—';
}

export function telegramWebhookLabel(telegram: TelegramStatus): string {
	return telegram.webhook?.url
		? adminStrings.integrationsWebhookConfigured
		: adminStrings.integrationsWebhookNotConfigured;
}

export function telegramPendingUpdates(telegram: TelegramStatus): number {
	return telegram.webhook?.pending ?? 0;
}

export function discordServerLabel(discord: DiscordStatus, guildConfigured: boolean): string {
	return (
		discord.guild?.name ?? (guildConfigured ? adminStrings.integrationsServerConfiguredLower : '—')
	);
}

export function discordRolesLabel(discord: DiscordStatus, guildConfigured: boolean): string {
	if (discord.roles.length) return discord.roles.map((role) => role.name).join(', ');
	return guildConfigured ? adminStrings.integrationsRolesConfiguredOAuth : '—';
}

export function discordBotLabel(discord: DiscordStatus): string {
	return discord.bot?.username ?? '—';
}

export function boostyChecklist(input: {
	config: IntegrationsConfig;
	telegram: TelegramStatus;
	discord: DiscordStatus;
}): string[] {
	const { config, telegram, discord } = input;
	return [
		adminStrings.integrationsBoostyAccountPrefix + config.boostyBlogName,
		adminStrings.integrationsBoostyTgPrefix +
			(telegram.chat?.title ?? adminStrings.integrationsBoostyTgFallback),
		adminStrings.integrationsBoostyDiscordPrefix +
			(discord.guild?.name ?? adminStrings.integrationsServerConfiguredLower),
		adminStrings.integrationsBoostyFlow
	];
}

/** Same message mapping the page used before the status refresh was extracted. */
export function integrationErrorMessage(error: unknown): string {
	if (error instanceof DOMException && error.name === 'AbortError')
		return adminStrings.integrationsTimeoutError;
	if (error instanceof Error) return error.message;
	return adminStrings.integrationsGenericError;
}

/** GET /api/admin/integrations with the 15s abort timeout. Throws on HTTP errors. */
export async function fetchIntegrationStatus(
	fetcher: typeof fetch = fetch,
	timeoutMs = INTEGRATION_STATUS_TIMEOUT_MS
): Promise<IntegrationStatusPayload> {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const response = await fetcher(INTEGRATION_STATUS_URL, {
			headers: { accept: 'application/json' },
			signal: controller.signal
		});
		if (!response.ok) throw new Error(adminStrings.integrationsCheckError);
		return (await response.json()) as IntegrationStatusPayload;
	} finally {
		clearTimeout(timeout);
	}
}
