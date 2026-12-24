import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NOTIFICATION_PREFERENCE_FIELD_KEYS } from '$lib/shared/settings';
import {
	DEFAULT_NOTIFICATION_PREFERENCES,
	NOTIFICATION_PREFERENCE_GROUPS,
	applyNotificationPreferencesSync,
	createNotificationPreferences,
	pushSubscriptionErrorMessage,
	resolvePushStatusText,
	resolvePushUnavailableMessage,
	telegramStatusText
} from './notificationPreferences';

describe('notificationPreferences', () => {
	it('fills defaults and keeps incoming values', () => {
		assert.deepEqual(createNotificationPreferences(null), DEFAULT_NOTIFICATION_PREFERENCES);
		const merged = createNotificationPreferences({
			...DEFAULT_NOTIFICATION_PREFERENCES,
			telegramNotifications: true,
			chapterNotifications: false
		});
		assert.equal(merged.telegramNotifications, true);
		assert.equal(merged.chapterNotifications, false);
		assert.equal(merged.paymentNotifications, true);
	});

	it('applies only boolean fields from a sync event', () => {
		const current = createNotificationPreferences(null);
		const next = applyNotificationPreferencesSync(current, {
			chapterNotifications: false,
			telegramQuiet: true,
			paymentNotifications: 'nope',
			unknownField: true
		});
		assert.equal(next.chapterNotifications, false);
		assert.equal(next.telegramQuiet, true);
		assert.equal(next.paymentNotifications, true);
		assert.equal(current.chapterNotifications, true);
		assert.equal(applyNotificationPreferencesSync(current, null), current);
		assert.equal(applyNotificationPreferencesSync(current, 'junk'), current);
	});

	it('resolves the push unavailable message branches', () => {
		const base = {
			pushSupported: true,
			pushConfigured: true,
			pushPublicKey: 'key',
			permission: 'default'
		};
		assert.equal(resolvePushUnavailableMessage(base), null);
		assert.match(
			resolvePushUnavailableMessage({ ...base, pushSupported: false }) ?? '',
			/не поддерживает/
		);
		assert.match(
			resolvePushUnavailableMessage({ ...base, pushConfigured: false }) ?? '',
			/не настроены/
		);
		assert.match(
			resolvePushUnavailableMessage({ ...base, pushPublicKey: null }) ?? '',
			/не настроены/
		);
		assert.match(
			resolvePushUnavailableMessage({ ...base, permission: 'denied' }) ?? '',
			/запрещены/
		);
	});

	it('builds the push status copy for every state', () => {
		const base = {
			checkingPush: false,
			pushUnavailableMessage: null,
			pushEnabledOnThisDevice: false,
			subscriptionCount: 0
		};
		assert.equal(
			resolvePushStatusText({ ...base, checkingPush: true }),
			'Проверяем поддержку на этом устройстве…'
		);
		assert.equal(
			resolvePushStatusText({ ...base, pushUnavailableMessage: 'Недоступно' }),
			'Недоступно'
		);
		assert.equal(
			resolvePushStatusText({ ...base, pushEnabledOnThisDevice: true, subscriptionCount: 2 }),
			'Push-уведомления включены на этом устройстве · устройств: 2.'
		);
		assert.equal(
			resolvePushStatusText({ ...base, pushEnabledOnThisDevice: true }),
			'Push-уведомления включены на этом устройстве.'
		);
		assert.equal(
			resolvePushStatusText(base),
			'Уведомления на это устройство, даже когда вкладка закрыта.'
		);
	});

	it('maps push subscription errors and telegram copy', () => {
		assert.match(pushSubscriptionErrorMessage('push-denied'), /запрещены/);
		assert.match(pushSubscriptionErrorMessage('push-dismissed'), /не выдано/);
		assert.match(pushSubscriptionErrorMessage('other'), /Не удалось включить/);
		assert.match(telegramStatusText(false, true), /не привязан/);
		assert.match(telegramStatusText(true, false), /не настроен/);
		assert.match(telegramStatusText(true, true), /Дублировать/);
	});

	it('describes every non-telegram preference field exactly once', () => {
		const keys = NOTIFICATION_PREFERENCE_GROUPS.flatMap((group) =>
			group.rows.map((row) => row.key)
		);
		const expected = NOTIFICATION_PREFERENCE_FIELD_KEYS.filter(
			(key) => key !== 'telegramNotifications' && key !== 'telegramQuiet'
		);
		assert.deepEqual([...keys].sort(), [...expected].sort());
		const ids = NOTIFICATION_PREFERENCE_GROUPS.flatMap((group) => group.rows.map((row) => row.id));
		assert.equal(new Set(ids).size, ids.length);
		for (const group of NOTIFICATION_PREFERENCE_GROUPS) {
			for (const row of group.rows) {
				assert.equal(row.description.endsWith('.'), true);
				assert.equal(typeof row.ariaLabel, 'string');
			}
		}
	});
});
