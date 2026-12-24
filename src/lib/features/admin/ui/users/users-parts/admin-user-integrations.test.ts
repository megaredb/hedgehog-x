import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import type { DiscordStatus, TelegramStatus } from '$lib/server/integrations/status';
import {
	boostyChecklist,
	discordBadgeLabel,
	discordBotLabel,
	discordModeLabel,
	discordRolesLabel,
	discordServerLabel,
	fetchIntegrationStatus,
	INTEGRATION_STATUS_URL,
	integrationErrorMessage,
	telegramBadgeLabel,
	telegramBotLabel,
	telegramChatIdLabel,
	telegramChatLabel,
	telegramPendingUpdates,
	telegramWebhookLabel,
	type IntegrationsConfig
} from './admin-user-integrations';

function config(overrides: Partial<IntegrationsConfig> = {}): IntegrationsConfig {
	return {
		telegramConfigured: true,
		discordConfigured: true,
		telegramChatConfigured: true,
		discordGuildConfigured: true,
		discordBotConfigured: true,
		boostyBlogUrl: 'https://boosty.to/hedgehoginc',
		boostyBlogName: 'hedgehoginc',
		boostyConfigured: true,
		...overrides
	};
}

function telegram(overrides: Partial<TelegramStatus> = {}): TelegramStatus {
	return {
		configured: true,
		bot: { id: 1, username: 'hedgehog_bot', first_name: 'Hedgehog' },
		chat: { id: -100123, type: 'supergroup', title: 'HEDGEHOG.INC' },
		webhook: {
			url: 'https://example.test/api/telegram/webhook',
			pending: 3,
			lastError: null,
			allowed: []
		},
		error: null,
		...overrides
	};
}

function discord(overrides: Partial<DiscordStatus> = {}): DiscordStatus {
	return {
		configured: true,
		mode: 'bot',
		bot: { id: '1', username: 'hedgehog' },
		guild: { id: '2', name: 'HEDGEHOG.INC' },
		roles: [{ id: '3', name: 'Подписчик' }],
		oauthCheck: null,
		error: null,
		...overrides
	};
}

describe('admin integration status labels', () => {
	it('selects the telegram badge text', () => {
		assert.equal(
			telegramBadgeLabel(config(), telegram(), true),
			adminStrings.integrationsCheckingBadge
		);
		assert.equal(
			telegramBadgeLabel(config({ telegramConfigured: false }), telegram(), false),
			adminStrings.integrationsNotConfigured
		);
		assert.equal(
			telegramBadgeLabel(config(), telegram({ error: 'нет связи' }), false),
			adminStrings.integrationsConfiguredError
		);
		assert.equal(
			telegramBadgeLabel(config(), telegram(), false),
			adminStrings.integrationsConfigured
		);
	});

	it('selects the discord badge text and mode label', () => {
		assert.equal(discordBadgeLabel(discord(), true), adminStrings.integrationsCheckingBadge);
		assert.equal(
			discordBadgeLabel(discord({ configured: false }), false),
			adminStrings.integrationsNotConfigured
		);
		assert.equal(
			discordBadgeLabel(discord({ mode: 'bot' }), false),
			adminStrings.integrationsDiscordModeBot
		);
		assert.equal(discordBadgeLabel(discord({ mode: 'oauth' }), false), 'OAuth');
		assert.equal(discordModeLabel('bot'), adminStrings.integrationsDiscordModeBot);
		assert.equal(discordModeLabel('oauth'), adminStrings.integrationsDiscordModeOAuth);
		assert.equal(discordModeLabel('none'), '—');
	});

	it('formats telegram fields with dash fallbacks', () => {
		assert.equal(telegramBotLabel(telegram()), '@hedgehog_bot');
		assert.equal(telegramBotLabel(telegram({ bot: null })), '—');
		assert.equal(telegramChatLabel(telegram()), 'HEDGEHOG.INC');
		assert.equal(telegramChatLabel(telegram({ chat: null })), '—');
		assert.equal(telegramChatIdLabel(telegram()), -100123);
		assert.equal(telegramChatIdLabel(telegram({ chat: null })), '—');
		assert.equal(telegramWebhookLabel(telegram()), adminStrings.integrationsWebhookConfigured);
		assert.equal(
			telegramWebhookLabel(telegram({ webhook: null })),
			adminStrings.integrationsWebhookNotConfigured
		);
		assert.equal(telegramPendingUpdates(telegram()), 3);
		assert.equal(telegramPendingUpdates(telegram({ webhook: null })), 0);
	});

	it('formats discord fields and role lists', () => {
		assert.equal(discordServerLabel(discord(), true), 'HEDGEHOG.INC');
		assert.equal(
			discordServerLabel(discord({ guild: null }), true),
			adminStrings.integrationsServerConfiguredLower
		);
		assert.equal(discordServerLabel(discord({ guild: null }), false), '—');
		assert.equal(discordRolesLabel(discord(), true), 'Подписчик');
		assert.equal(
			discordRolesLabel(discord({ roles: [] }), true),
			adminStrings.integrationsRolesConfiguredOAuth
		);
		assert.equal(discordRolesLabel(discord({ roles: [] }), false), '—');
		assert.equal(discordBotLabel(discord()), 'hedgehog');
		assert.equal(discordBotLabel(discord({ bot: null })), '—');
	});

	it('builds the boosty checklist from the current status', () => {
		const list = boostyChecklist({ config: config(), telegram: telegram(), discord: discord() });
		assert.equal(list.length, 4);
		assert.equal(list[0], adminStrings.integrationsBoostyAccountPrefix + 'hedgehoginc');
		assert.equal(list[1], adminStrings.integrationsBoostyTgPrefix + 'HEDGEHOG.INC');
		assert.equal(list[2], adminStrings.integrationsBoostyDiscordPrefix + 'HEDGEHOG.INC');
		assert.equal(list[3], adminStrings.integrationsBoostyFlow);
		const fallback = boostyChecklist({
			config: config(),
			telegram: telegram({ chat: null }),
			discord: discord({ guild: null })
		});
		assert.equal(
			fallback[1],
			adminStrings.integrationsBoostyTgPrefix + adminStrings.integrationsBoostyTgFallback
		);
		assert.equal(
			fallback[2],
			adminStrings.integrationsBoostyDiscordPrefix + adminStrings.integrationsServerConfiguredLower
		);
	});

	it('maps refresh errors to the timeout or generic messages', () => {
		assert.equal(
			integrationErrorMessage(new DOMException('aborted', 'AbortError')),
			adminStrings.integrationsTimeoutError
		);
		assert.equal(integrationErrorMessage(new Error('boom')), 'boom');
		assert.equal(integrationErrorMessage('странно'), adminStrings.integrationsGenericError);
	});
});

describe('fetchIntegrationStatus', () => {
	it('requests the status endpoint and returns the payload', async () => {
		let requested = '';
		let headers: HeadersInit | undefined;
		const payload = { telegram: telegram(), discord: discord() };
		const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
			requested = String(input);
			headers = init?.headers;
			return new Response(JSON.stringify(payload), { status: 200 });
		}) as typeof fetch;
		const result = await fetchIntegrationStatus(fetcher);
		assert.equal(requested, INTEGRATION_STATUS_URL);
		assert.deepEqual(headers, { accept: 'application/json' });
		assert.deepEqual(result, payload);
	});

	it('throws the configured message on a non-ok response', async () => {
		const fetcher = (async () => new Response('nope', { status: 500 })) as typeof fetch;
		await assert.rejects(fetchIntegrationStatus(fetcher), {
			message: adminStrings.integrationsCheckError
		});
	});

	it('aborts after the supplied timeout', async () => {
		const fetcher = ((_input: RequestInfo | URL, init?: RequestInit) =>
			new Promise<Response>((_resolve, reject) => {
				init?.signal?.addEventListener('abort', () => {
					reject(new DOMException('aborted', 'AbortError'));
				});
			})) as typeof fetch;
		await assert.rejects(fetchIntegrationStatus(fetcher, 5), (error: unknown) => {
			return error instanceof DOMException && error.name === 'AbortError';
		});
	});
});
