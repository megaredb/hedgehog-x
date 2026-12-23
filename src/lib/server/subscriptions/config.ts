import { env } from '$env/dynamic/private';
import { DEFAULT_BOOSTY_URL } from '$lib/shared/types';

function trim(value: string | undefined): string {
	return value?.trim() ?? '';
}

const boostyBlogUrl = DEFAULT_BOOSTY_URL;
const boostyBlogName = boostyBlogUrl.split('/').filter(Boolean).pop() ?? 'hedgehoginc';

export const subscriptionConfig = {
	telegramChatId: trim(env.TELEGRAM_SUBSCRIPTION_CHAT_ID),
	telegramWebhookSecret: trim(env.TELEGRAM_WEBHOOK_SECRET),
	telegramBotToken: trim(env.TELEGRAM_BOT_TOKEN),
	discordGuildId: trim(env.DISCORD_GUILD_ID),
	discordRoleIds: trim(env.DISCORD_SUBSCRIBER_ROLE_IDS)
		.split(',')
		.map((value) => value.trim())
		.filter(Boolean),
	discordBotToken: trim(env.DISCORD_BOT_TOKEN),
	boostyBlogUrl,
	boostyBlogName
};

export function isTelegramConfigured(): boolean {
	return Boolean(subscriptionConfig.telegramChatId && subscriptionConfig.telegramBotToken);
}

export function isDiscordConfigured(): boolean {
	return Boolean(subscriptionConfig.discordGuildId && subscriptionConfig.discordRoleIds.length);
}

export function publicSubscriptionConfig() {
	return {
		telegramConfigured: isTelegramConfigured(),
		discordConfigured: isDiscordConfigured(),
		telegramChatConfigured: Boolean(subscriptionConfig.telegramChatId),
		discordGuildConfigured: Boolean(subscriptionConfig.discordGuildId),
		discordBotConfigured: Boolean(subscriptionConfig.discordBotToken),
		boostyBlogUrl: subscriptionConfig.boostyBlogUrl,
		boostyBlogName: subscriptionConfig.boostyBlogName,
		boostyConfigured: Boolean(boostyBlogUrl)
	};
}
