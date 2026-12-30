import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	NOTIFICATION_PREFERENCE_FIELD_KEYS,
	mergePreferencesPatches,
	normalizePreferencesPatch,
	PREFERENCE_FIELD_KEYS
} from '$lib/shared/settings/preferences';

describe('notification preferences in the shared preferences sync', () => {
	it('includes all account-wide notification categories but excludes device-local push', () => {
		assert.deepEqual(NOTIFICATION_PREFERENCE_FIELD_KEYS, [
			'chapterNotifications',
			'paymentNotifications',
			'subscriptionExpiryNotifications',
			'systemNotifications',
			'leaderboardNotifications',
			'proposalNotifications',
			'broadcastOfficialNotifications',
			'broadcastCommunityNotifications',
			'telegramNotifications',
			'telegramQuiet'
		]);
		for (const key of NOTIFICATION_PREFERENCE_FIELD_KEYS) {
			assert.ok((PREFERENCE_FIELD_KEYS as readonly string[]).includes(key));
		}
		const normalized = normalizePreferencesPatch({
			chapterNotifications: false,
			paymentNotifications: true,
			systemNotifications: false,
			leaderboardNotifications: false,
			proposalNotifications: true,
			broadcastOfficialNotifications: false,
			broadcastCommunityNotifications: false,
			telegramNotifications: true,
			telegramQuiet: true,
			pushNotifications: false,
			pushQuiet: true,
			updatedAt: 5000
		});
		assert.ok(normalized);
		assert.equal('pushNotifications' in normalized, false);
		assert.equal('pushQuiet' in normalized, false);
		assert.equal(normalized.chapterNotifications, false);
		assert.equal(normalized.leaderboardNotifications, false);
		assert.equal(normalized.telegramQuiet, true);
	});

	it('merges notification patches independently by field timestamp', () => {
		const merged = mergePreferencesPatches([
			{ chapterNotifications: false, updatedAt: 2000 },
			{ chapterNotifications: true, updatedAt: 3000 },
			{ paymentNotifications: false, updatedAt: 4000 }
		]);
		assert.ok(merged);
		assert.equal(merged.chapterNotifications, true);
		assert.equal(merged.paymentNotifications, false);
		assert.equal(merged.updatedAt, 4000);
	});
});

describe('snowfall preference in the shared sync', () => {
	it('accepts a boolean opt-out and exposes it to field timestamps', () => {
		assert.ok((PREFERENCE_FIELD_KEYS as readonly string[]).includes('snowfall'));
		const patch = normalizePreferencesPatch(
			{ snowfall: false, updatedAt: 5000, fieldTimestamps: { snowfall: 5000 } },
			6000
		);
		assert.ok(patch);
		assert.equal(patch.snowfall, false);
		assert.equal(patch.fieldTimestamps?.snowfall, 5000);
		assert.equal(normalizePreferencesPatch({ snowfall: 'yes' }), null);
	});
});
