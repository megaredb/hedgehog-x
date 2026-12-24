import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildTelegramButtonRows,
	DEFAULT_TELEGRAM_BUTTON_SETTINGS,
	normalizeTelegramButtonSettings,
	validateTelegramButtonSettings
} from '$lib/entities/notification/telegram-buttons';

const origins = {
	primary: 'https://dev.hedgehog-inc.one',
	ru: 'https://ru-dev.hedgehog-inc.one'
};

describe('Telegram notification buttons', () => {
	it('always opens the notifications page on both mirrors', () => {
		assert.deepEqual(buildTelegramButtonRows({ kind: 'system', origins }), [
			[
				{ text: '🌐 Открыть уведомление', url: 'https://dev.hedgehog-inc.one/notifications' },
				{ text: '🇷🇺 Открыть уведомление', url: 'https://ru-dev.hedgehog-inc.one/notifications' }
			]
		]);
		const newChapter = buildTelegramButtonRows({
			kind: 'new_chapter',
			listenHref: '/books/overlord/overlord_vol_12?ch=ch1',
			origins
		});
		assert.equal(newChapter[0][0].url, 'https://dev.hedgehog-inc.one/notifications');
		assert.equal(newChapter[0][1].url, 'https://ru-dev.hedgehog-inc.one/notifications');
	});

	it('adds listen buttons only for a new chapter, using the share link', () => {
		const rows = buildTelegramButtonRows({
			kind: 'new_chapter',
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
			buildTelegramButtonRows({ kind: 'system', listenHref: '/listen', origins }).length,
			1
		);
	});

	it('honours four independent button switches', () => {
		const base = { ...DEFAULT_TELEGRAM_BUTTON_SETTINGS };
		assert.deepEqual(
			buildTelegramButtonRows({
				kind: 'system',
				origins,
				settings: { ...base, primaryOpenEnabled: false, ruListenEnabled: false }
			}),
			[[{ text: '🇷🇺 Открыть уведомление', url: origins.ru + '/notifications' }]]
		);
		const chapterSettings = {
			...base,
			primaryOpenEnabled: false,
			ruOpenEnabled: true,
			primaryListenEnabled: false,
			ruListenEnabled: true
		};
		const rows = buildTelegramButtonRows({
			kind: 'new_chapter',
			listenHref: '/books/x?ch=ch1',
			origins,
			settings: chapterSettings
		});
		assert.equal(rows[0].length, 1);
		assert.equal(rows[0][0].text, '🇷🇺 Открыть уведомление');
		assert.equal(rows[1].length, 1);
		assert.equal(rows[1][0].text, '🇷🇺🎧 Слушать');
		assert.deepEqual(
			buildTelegramButtonRows({
				kind: 'new_chapter',
				listenHref: '/books/x?ch=ch1',
				origins,
				settings: {
					...base,
					primaryOpenEnabled: false,
					ruOpenEnabled: false,
					primaryListenEnabled: false,
					ruListenEnabled: false
				}
			}),
			[]
		);
	});

	it('skips buttons for a missing RU origin and keeps legacy setting migration', () => {
		assert.equal(
			buildTelegramButtonRows({
				kind: 'system',
				origins: { primary: origins.primary, ru: null }
			})[0].length,
			1
		);
		const legacy = normalizeTelegramButtonSettings({
			primaryEnabled: false,
			ruEnabled: true,
			primaryOpenText: '  Открыть   сейчас ',
			ruListenText: ''
		});
		assert.equal(legacy.primaryOpenEnabled, false);
		assert.equal(legacy.primaryListenEnabled, false);
		assert.equal(legacy.ruOpenEnabled, true);
		assert.equal(legacy.ruListenEnabled, true);
		assert.equal(legacy.primaryOpenText, 'Открыть сейчас');
		assert.equal(legacy.ruOpenText, DEFAULT_TELEGRAM_BUTTON_SETTINGS.ruOpenText);
		assert.equal(legacy.ruListenText, DEFAULT_TELEGRAM_BUTTON_SETTINGS.ruListenText);
		assert.equal(
			normalizeTelegramButtonSettings({ primaryEnabled: false, primaryOpenEnabled: true })
				.primaryOpenEnabled,
			true
		);
	});

	it('validates new and legacy admin payloads', () => {
		const texts = {
			primaryOpenText: 'Открыть',
			ruOpenText: 'Открыть RU',
			primaryListenText: 'Слушать',
			ruListenText: 'Слушать RU'
		};
		const current = validateTelegramButtonSettings({
			primaryOpenEnabled: true,
			ruOpenEnabled: false,
			primaryListenEnabled: true,
			ruListenEnabled: true,
			...texts
		});
		assert.equal(current.ok, true);
		if (current.ok) {
			assert.equal(current.settings.ruOpenEnabled, false);
			assert.equal('primaryEnabled' in current.settings, false);
		}
		const legacy = validateTelegramButtonSettings({
			primaryEnabled: false,
			ruEnabled: true,
			...texts
		});
		assert.equal(legacy.ok, true);
		if (legacy.ok) {
			assert.equal(legacy.settings.primaryOpenEnabled, false);
			assert.equal(legacy.settings.primaryListenEnabled, false);
			assert.equal(legacy.settings.ruListenEnabled, true);
		}
		assert.equal(
			validateTelegramButtonSettings({ ...texts, primaryOpenEnabled: true, ruOpenEnabled: true })
				.ok,
			false
		);
		assert.equal(
			validateTelegramButtonSettings({
				primaryOpenEnabled: true,
				ruOpenEnabled: true,
				primaryListenEnabled: true,
				ruListenEnabled: true,
				...texts,
				primaryOpenText: 'x'.repeat(65)
			}).ok,
			false
		);
	});
});
