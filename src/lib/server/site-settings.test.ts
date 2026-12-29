import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	DEFAULT_FEATURE_SETTINGS,
	DEFAULT_MEDIA_SETTINGS,
	directMediaUrl,
	deriveMediaDirectBase,
	normalizeDonorsLimit,
	normalizeFeatureSettings,
	normalizeMediaSettings,
	normalizeMirrors,
	normalizeUploadSettings,
	DEFAULT_UPLOAD_SETTINGS
} from '$lib/server/site-settings';
import { DEFAULT_SITE_MIRRORS } from '$lib/shared/types/site';

describe('site settings normalization', () => {
	it('normalizes media proxy settings and direct base URL', () => {
		assert.deepEqual(normalizeMediaSettings(undefined), DEFAULT_MEDIA_SETTINGS);
		assert.deepEqual(
			normalizeMediaSettings({
				mediaProxyEnabled: false,
				mediaDirectBaseUrl: 'https://cdn.example.com/'
			}),
			{ mediaProxyEnabled: false, mediaDirectBaseUrl: 'https://cdn.example.com' }
		);
		assert.equal(
			normalizeMediaSettings({ mediaDirectBaseUrl: 'javascript:alert(1)' }).mediaDirectBaseUrl,
			''
		);
	});

	it('normalizes donor leaderboard limits with an unlimited mode', () => {
		assert.deepEqual(normalizeFeatureSettings(undefined), {
			donorsPageEnabled: true,
			donorsLeaderboardUnlimited: false,
			donorsLeaderboardLimit: DEFAULT_FEATURE_SETTINGS.donorsLeaderboardLimit,
			broadcastViewAll: false,
			broadcastCreateAll: false,
			broadcastCoverUploads: true,
			broadcastWhatsAvailableItems: DEFAULT_FEATURE_SETTINGS.broadcastWhatsAvailableItems,
			offlineWarmAll: false,
			timecodeSubmissionsEnabled: false,
			timecodeSubmissionsAccessMode: 'all',
			hideChapterNavButtons: false,
			snowfallEnabled: false
		});
		assert.deepEqual(
			normalizeFeatureSettings({
				donorsPageEnabled: false,
				donorsLeaderboardUnlimited: true,
				donorsLeaderboardLimit: 10
			}),
			{
				donorsPageEnabled: false,
				donorsLeaderboardUnlimited: true,
				donorsLeaderboardLimit: 10,
				broadcastViewAll: false,
				broadcastCreateAll: false,
				broadcastCoverUploads: true,
				broadcastWhatsAvailableItems: DEFAULT_FEATURE_SETTINGS.broadcastWhatsAvailableItems,
				offlineWarmAll: false,
				timecodeSubmissionsEnabled: false,
				timecodeSubmissionsAccessMode: 'all',
				hideChapterNavButtons: false,
				snowfallEnabled: false
			}
		);
		assert.equal(normalizeFeatureSettings({ offlineWarmAll: true }).offlineWarmAll, true);
		assert.equal(normalizeFeatureSettings({ offlineWarmAll: 'yes' }).offlineWarmAll, false);
		assert.equal(
			normalizeFeatureSettings({ timecodeSubmissionsEnabled: true }).timecodeSubmissionsEnabled,
			true
		);
		assert.equal(
			normalizeFeatureSettings({ timecodeSubmissionsAccessMode: 'whitelist' })
				.timecodeSubmissionsAccessMode,
			'whitelist'
		);
		assert.deepEqual(
			normalizeFeatureSettings({ broadcastWhatsAvailableItems: [' • один ', '', 'два'] })
				.broadcastWhatsAvailableItems,
			['один', 'два']
		);
		assert.equal(
			normalizeFeatureSettings({ hideChapterNavButtons: true }).hideChapterNavButtons,
			true
		);
		assert.equal(
			normalizeFeatureSettings({ hideChapterNavButtons: 'yes' }).hideChapterNavButtons,
			false
		);
		assert.equal(normalizeDonorsLimit('5000'), 1000);
		assert.equal(normalizeDonorsLimit(0), 1);
		assert.equal(normalizeDonorsLimit('abc'), 50);
	});

	it('normalizes upload limits and clamps them to the supported range', () => {
		assert.deepEqual(normalizeUploadSettings(undefined), DEFAULT_UPLOAD_SETTINGS);
		const normalized = normalizeUploadSettings({
			imageMaxBytes: 1,
			audioMaxBytes: 999999999999,
			videoMaxBytes: 50 * 1024 * 1024,
			documentMaxBytes: 30 * 1024 * 1024
		});
		assert.equal(normalized.imageMaxBytes, 1024 * 1024);
		assert.equal(normalized.audioMaxBytes, 2048 * 1024 * 1024);
		assert.equal(normalized.videoMaxBytes, 50 * 1024 * 1024);
		assert.equal(normalized.documentMaxBytes, 30 * 1024 * 1024);
	});

	it('derives the media base from the default enabled mirror', () => {
		assert.equal(
			deriveMediaDirectBase([
				{
					id: 'disabled',
					label: 'Disabled',
					description: '',
					host: 'off.example.com',
					enabled: false,
					autoRole: 'default'
				},
				{
					id: 'ru',
					label: 'RU',
					description: '',
					host: 'ru.example.com',
					enabled: true,
					autoRole: 'ru'
				},
				{
					id: 'main',
					label: 'Main',
					description: '',
					host: 'main.example.com',
					enabled: true,
					autoRole: 'default'
				}
			]),
			'https://main.example.com'
		);
		assert.equal(deriveMediaDirectBase([]), '');
	});

	it('builds a direct media URL only when proxying is disabled', () => {
		const proxied = normalizeMediaSettings({
			mediaProxyEnabled: true,
			mediaDirectBaseUrl: 'https://cdn.example.com'
		});
		assert.equal(directMediaUrl(proxied, 'folder/file name.mp3'), null);

		const direct = normalizeMediaSettings({
			mediaProxyEnabled: false,
			mediaDirectBaseUrl: 'https://cdn.example.com'
		});
		assert.equal(
			directMediaUrl(direct, 'folder/file name.mp3'),
			'https://cdn.example.com/folder/file%20name.mp3'
		);
	});

	it('falls back to the default mirrors when input is missing', () => {
		assert.deepEqual(normalizeMirrors(undefined), DEFAULT_SITE_MIRRORS);
		assert.deepEqual(normalizeMirrors([]), DEFAULT_SITE_MIRRORS);
	});

	it('normalizes mirror hosts, labels and flags', () => {
		const mirrors = normalizeMirrors([
			{
				id: 'custom',
				host: 'https://Files.Example.com/path',
				label: '',
				enabled: false,
				autoRole: 'unknown'
			},
			{
				id: 'no-host',
				host: '',
				label: 'Dropped'
			}
		]);

		assert.deepEqual(mirrors, [
			{
				id: 'custom',
				host: 'files.example.com',
				label: 'files.example.com',
				description: '',
				enabled: false,
				autoRole: 'none'
			}
		]);
	});

	it('keeps auto roles and generates unique ids for duplicates', () => {
		const mirrors = normalizeMirrors([
			{ id: 'same', host: 'one.example.com', autoRole: 'default' },
			{ id: 'same', host: 'two.example.com', autoRole: 'ru' }
		]);

		assert.equal(mirrors[0]?.autoRole, 'default');
		assert.equal(mirrors[1]?.autoRole, 'ru');
		assert.notEqual(mirrors[0]?.id, mirrors[1]?.id);
	});
});
