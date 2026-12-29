import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	isAdScheduleActive,
	normalizeAdSettings,
	selectCustomBanner,
	shouldShowAdPlacement
} from '$lib/entities/ad/selector';

describe('ads/selector', () => {
	it('normalizes ad settings safely and rejects javascript URLs', () => {
		const normalized = normalizeAdSettings({
			adsEnabled: true,
			hideForSubscribers: true,
			placements: {
				catalog_top: {
					enabled: true,
					provider: 'yandex_rtb',
					yandexBlockId: 'R-A-123456-1',
					heightPx: 999
				},
				book_below_volumes: {
					enabled: true,
					provider: 'external_iframe',
					iframeUrl: 'http://insecure.example.com/ad'
				}
			},
			banners: [
				{
					id: 'b1',
					enabled: true,
					placement: 'volume_below_chapters',
					title: 'Поддержите HEDGEHOG.INC',
					targetUrl: 'javascript:alert(1)',
					imageUrl: '/logo.webp',
					weight: 20
				}
			]
		});

		assert.equal(normalized.adsEnabled, true);
		assert.equal(normalized.placements.catalog_top.provider, 'yandex_rtb');
		assert.equal(normalized.placements.catalog_top.heightPx, 420);
		assert.equal(normalized.placements.book_below_volumes.iframeUrl, '');
		assert.equal(normalized.banners.length, 1);
		assert.equal(normalized.banners[0].targetUrl, '');
		assert.equal(normalized.banners[0].imageUrl, '/logo.webp');
	});

	it('hides ads when disabled or for subscribers/admins', () => {
		const settings = normalizeAdSettings({
			adsEnabled: true,
			hideForSubscribers: true,
			placements: {
				catalog_top: { enabled: true, provider: 'custom' }
			},
			banners: [
				{
					id: 'promo',
					enabled: true,
					placement: 'all',
					title: 'Промо',
					targetUrl: '/subscription',
					weight: 10
				}
			]
		});

		assert.equal(
			shouldShowAdPlacement(settings, 'catalog_top', { subscriptionActive: false, isAdmin: false }),
			true
		);
		assert.equal(
			shouldShowAdPlacement(settings, 'catalog_top', { subscriptionActive: true, isAdmin: false }),
			false
		);
		assert.equal(
			shouldShowAdPlacement(settings, 'catalog_top', { subscriptionActive: false, isAdmin: true }),
			false
		);
		assert.equal(
			shouldShowAdPlacement({ ...settings, adsEnabled: false }, 'catalog_top', {
				subscriptionActive: false,
				isAdmin: false
			}),
			false
		);
	});

	it('selects custom banners according to placement and weight', () => {
		const settings = normalizeAdSettings({
			adsEnabled: true,
			banners: [
				{ id: 'a', enabled: true, placement: 'catalog_top', title: 'A', weight: 1 },
				{ id: 'b', enabled: true, placement: 'catalog_top', title: 'B', weight: 3 },
				{ id: 'c', enabled: false, placement: 'catalog_top', title: 'C', weight: 10 }
			]
		});
		assert.equal(selectCustomBanner(settings.banners, 'catalog_top', 0)?.id, 'a');
		assert.equal(selectCustomBanner(settings.banners, 'catalog_top', 1)?.id, 'b');
		assert.equal(selectCustomBanner(settings.banners, 'catalog_top', 3)?.id, 'b');
		assert.equal(selectCustomBanner(settings.banners, 'volume_below_chapters', 0), null);
	});

	it('normalizes the per-slot schedule safely', () => {
		const settings = normalizeAdSettings({
			placements: {
				catalog_top: {
					enabled: true,
					schedule: {
						enabled: true,
						startsAt: '2026-12-01',
						endsAt: 'not-a-date',
						days: [0, 3, 3, 9],
						startTime: '10:00',
						endTime: '25:00'
					}
				}
			}
		});

		const schedule = settings.placements.catalog_top.schedule;
		assert.equal(schedule.enabled, true);
		assert.equal(schedule.startsAt, '2026-12-01');
		assert.equal(schedule.endsAt, '');
		assert.deepEqual(schedule.days, [3]);
		assert.equal(schedule.startTime, '10:00');
		assert.equal(schedule.endTime, '');
	});

	it('checks date, weekday and time windows in Moscow time', () => {
		const schedule = {
			enabled: true,
			startsAt: '2026-12-01',
			endsAt: '2026-12-31',
			days: [3],
			startTime: '10:00',
			endTime: '12:00'
		};

		// 08:30Z = 11:30 MSK, Wednesday 2 Dec 2026.
		assert.equal(isAdScheduleActive(schedule, new Date('2026-12-02T08:30:00Z')), true);
		// 09:30Z = 12:30 MSK — outside the time window.
		assert.equal(isAdScheduleActive(schedule, new Date('2026-12-02T09:30:00Z')), false);
		// Thursday.
		assert.equal(isAdScheduleActive(schedule, new Date('2026-12-03T08:30:00Z')), false);
		// Before the start date.
		assert.equal(isAdScheduleActive(schedule, new Date('2026-11-30T08:30:00Z')), false);
		// Disabled schedule is always active.
		assert.equal(
			isAdScheduleActive({ ...schedule, enabled: false }, new Date('2026-12-01T00:00:00Z')),
			true
		);
	});

	it('supports overnight time windows', () => {
		const schedule = {
			enabled: true,
			startsAt: '',
			endsAt: '',
			days: [],
			startTime: '22:00',
			endTime: '02:00'
		};
		// 20:30Z = 23:30 MSK.
		assert.equal(isAdScheduleActive(schedule, new Date('2026-12-02T20:30:00Z')), true);
		// 23:30Z = 02:30 MSK next day.
		assert.equal(isAdScheduleActive(schedule, new Date('2026-12-02T23:30:00Z')), false);
	});

	it('hides a placement outside its schedule', () => {
		const settings = normalizeAdSettings({
			adsEnabled: true,
			hideForSubscribers: false,
			placements: {
				catalog_top: {
					enabled: true,
					schedule: {
						enabled: true,
						startsAt: '2026-12-01',
						endsAt: '2026-12-31',
						days: [3],
						startTime: '10:00',
						endTime: '12:00'
					}
				}
			},
			banners: [{ id: 'promo', enabled: true, placement: 'all', title: 'Промо', weight: 10 }]
		});
		const viewer = { subscriptionActive: false, isAdmin: false };

		assert.equal(
			shouldShowAdPlacement(settings, 'catalog_top', viewer, new Date('2026-12-02T08:30:00Z')),
			true
		);
		assert.equal(
			shouldShowAdPlacement(settings, 'catalog_top', viewer, new Date('2026-12-02T09:30:00Z')),
			false
		);
	});

	it('normalizes banner media (image, GIF, video)', () => {
		const settings = normalizeAdSettings({
			banners: [
				{ id: 'img', title: 'Картинка', imageUrl: '/logo.webp' },
				{
					id: 'vid',
					title: 'Видео',
					mediaType: 'video',
					videoUrl: 'https://cdn.example.com/ad.mp4',
					imageUrl: 'javascript:alert(1)'
				}
			]
		});
		assert.equal(settings.banners[0].mediaType, 'image');
		assert.equal(settings.banners[0].videoUrl, '');
		assert.equal(settings.banners[1].mediaType, 'video');
		assert.equal(settings.banners[1].videoUrl, 'https://cdn.example.com/ad.mp4');
		assert.equal(settings.banners[1].imageUrl, '');
	});
});
