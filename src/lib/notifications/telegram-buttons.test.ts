import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildTelegramButtonRows,
	DEFAULT_TELEGRAM_BUTTON_SETTINGS,
	normalizeTelegramButtonSettings,
	validateTelegramButtonSettings
} from './telegram-buttons';

const origins = {
	primary: 'https://dev.hedgehog-inc.one',
	ru: 'https://ru-dev.hedgehog-inc.one'
};

describe('Telegram notification buttons', () => {
	it('builds two open buttons for a regular notification', () => {
		assert.deepEqual(buildTelegramButtonRows({ kind: 'system', href: '/subscription', origins }), [
			[
				{ text: '🌐 Открыть уведомление', url: 'https://dev.hedgehog-inc.one/subscription' },
				{ text: '🇷🇺 Открыть уведомление', url: 'https://ru-dev.hedgehog-inc.one/subscription' }
			]
		]);
	});

	it('adds two listen buttons only for a new chapter', () => {
		const rows = buildTelegramButtonRows({
			kind: 'new_chapter',
			href: '/books/overlord/overlord_vol_12?chapter=ch1&version=default',
			listenHref: '/books/overlord/overlord_vol_12?ch=ch1',
			origins
		});
		assert.equal(rows.length, 2);
		assert.deepEqual(rows[1], [
			{
				text: '🎧 Слушать',
				url: 'https://dev.hedgehog-inc.one/books/overlord/overlord_vol_12?ch=ch1'
			},
			{
				text: '🇷🇺🎧 Слушать',
				url: 'https://ru-dev.hedgehog-inc.one/books/overlord/overlord_vol_12?ch=ch1'
			}
		]);
		assert.equal(
			buildTelegramButtonRows({ kind: 'system', href: '/x', listenHref: '/listen', origins })
				.length,
			1
		);
	});

	it('honours mirror toggles and missing RU origin', () => {
		const settings = { ...DEFAULT_TELEGRAM_BUTTON_SETTINGS, ruEnabled: false };
		assert.deepEqual(
			buildTelegramButtonRows({ kind: 'payment', href: '/subscription', origins, settings }),
			[[{ text: '🌐 Открыть уведомление', url: 'https://dev.hedgehog-inc.one/subscription' }]]
		);
		assert.equal(
			buildTelegramButtonRows({
				kind: 'system',
				href: '/x',
				origins: { primary: origins.primary, ru: null }
			})[0].length,
			1
		);
		assert.deepEqual(
			buildTelegramButtonRows({
				kind: 'system',
				href: '/x',
				origins,
				settings: { ...DEFAULT_TELEGRAM_BUTTON_SETTINGS, primaryEnabled: false, ruEnabled: false }
			}),
			[]
		);
	});

	it('rewrites own absolute URLs to each mirror and falls back to /notifications', () => {
		const rows = buildTelegramButtonRows({
			kind: 'system',
			href: 'https://dev.hedgehog-inc.one/subscription?from=bot#top',
			origins
		});
		assert.equal(rows[0][0].url, 'https://dev.hedgehog-inc.one/subscription?from=bot#top');
		assert.equal(rows[0][1].url, 'https://ru-dev.hedgehog-inc.one/subscription?from=bot#top');
		assert.equal(
			buildTelegramButtonRows({ kind: 'system', href: null, origins })[0][0].url,
			'https://dev.hedgehog-inc.one/notifications'
		);
	});

	it('normalizes stored settings and validates admin input', () => {
		const normalized = normalizeTelegramButtonSettings({
			ruEnabled: false,
			primaryOpenText: '  Открыть   сейчас ',
			ruListenText: ''
		});
		assert.equal(normalized.primaryOpenText, 'Открыть сейчас');
		assert.equal(normalized.ruEnabled, false);
		assert.equal(normalized.ruOpenText, DEFAULT_TELEGRAM_BUTTON_SETTINGS.ruOpenText);
		assert.equal(normalized.ruListenText, DEFAULT_TELEGRAM_BUTTON_SETTINGS.ruListenText);
		assert.equal(
			validateTelegramButtonSettings({
				primaryEnabled: true,
				ruEnabled: true,
				primaryOpenText: 'Открыть',
				ruOpenText: 'Открыть RU',
				primaryListenText: 'Слушать',
				ruListenText: 'Слушать RU'
			}).ok,
			true
		);
		assert.equal(
			validateTelegramButtonSettings({
				primaryEnabled: true,
				ruEnabled: true,
				primaryOpenText: 'x'.repeat(65),
				ruOpenText: 'ok',
				primaryListenText: 'ok',
				ruListenText: 'ok'
			}).ok,
			false
		);
	});
});
