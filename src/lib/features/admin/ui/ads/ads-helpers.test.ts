import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import {
	AD_BANNER_ACCENT_COLORS,
	AD_BANNER_TEXT_LIMITS,
	adBannerAccentBackground,
	adBannerAccentLabel,
	adBannerAccentSwatch,
	adBannerCardStyle,
	adBannerMediaLabels,
	normalizeAdBannerText,
	toggleAdScheduleDay
} from './ads-helpers';

describe('ad banner text normalization', () => {
	it('collapses whitespace and trims the edited text', () => {
		assert.equal(normalizeAdBannerText('title', '  Скидка   на\nподписку  '), 'Скидка на подписку');
		assert.equal(normalizeAdBannerText('description', 'строка\tдва'), 'строка два');
	});

	it('clamps every field to its own limit', () => {
		assert.equal(normalizeAdBannerText('title', 'x'.repeat(500)).length, 120);
		assert.equal(normalizeAdBannerText('description', 'x'.repeat(500)).length, 260);
		assert.equal(normalizeAdBannerText('ctaLabel', 'x'.repeat(500)).length, 40);
		assert.equal(normalizeAdBannerText('targetUrl', 'x'.repeat(2000)).length, 1024);
		assert.deepEqual(AD_BANNER_TEXT_LIMITS, {
			title: 120,
			description: 260,
			ctaLabel: 40,
			targetUrl: 1024
		});
	});

	it('returns an empty string for empty or missing text', () => {
		assert.equal(normalizeAdBannerText('title', undefined), '');
		assert.equal(normalizeAdBannerText('ctaLabel', null), '');
		assert.equal(normalizeAdBannerText('description', '   '), '');
	});

	it('keeps text that already fits unchanged', () => {
		assert.equal(normalizeAdBannerText('ctaLabel', 'Поддержать'), 'Поддержать');
	});
});

describe('ad banner accent palette', () => {
	it('starts with the no-accent option and has six colors', () => {
		assert.deepEqual(AD_BANNER_ACCENT_COLORS, [
			'',
			'#10b981',
			'#f59e0b',
			'#6366f1',
			'#0ea5e9',
			'#f43f5e'
		]);
	});

	it('labels accent colors through adminStrings', () => {
		assert.equal(adBannerAccentLabel(''), adminStrings.adBannerNoAccent);
		assert.equal(
			adBannerAccentLabel('#10b981'),
			adminStrings.adBannerAccentColorPrefix + '#10b981'
		);
	});

	it('builds the card gradient only for an accent', () => {
		assert.equal(adBannerAccentBackground(''), '');
		assert.match(adBannerAccentBackground('#0ea5e9'), /linear-gradient\(135deg, #0ea5e922/);
		assert.equal(adBannerCardStyle(180, ''), 'min-height: 180px; ');
		assert.match(adBannerCardStyle(112, '#f59e0b'), /^min-height: 112px; background:/);
	});

	it('returns transparent swatch for the no-accent option', () => {
		assert.equal(adBannerAccentSwatch(''), 'background: transparent;');
		assert.equal(adBannerAccentSwatch('#6366f1'), 'background: #6366f1; border-color: #6366f1;');
	});
});

describe('ad banner media labels', () => {
	it('picks image labels for image media', () => {
		assert.deepEqual(adBannerMediaLabels('image'), {
			replace: adminStrings.adBannerReplaceImage,
			remove: adminStrings.adBannerDeleteImage
		});
	});

	it('picks video labels for video media', () => {
		assert.deepEqual(adBannerMediaLabels('video'), {
			replace: adminStrings.adBannerReplaceVideo,
			remove: adminStrings.adBannerDeleteVideo
		});
	});
});

describe('ad schedule weekdays', () => {
	it('adds a day in sorted order without mutating the input', () => {
		const days = [1, 5];
		assert.deepEqual(toggleAdScheduleDay(days, 3), [1, 3, 5]);
		assert.deepEqual(days, [1, 5]);
	});

	it('removes an existing day', () => {
		assert.deepEqual(toggleAdScheduleDay([1, 3, 5], 3), [1, 5]);
	});

	it('does not duplicate an existing day and normalizes duplicates', () => {
		assert.deepEqual(toggleAdScheduleDay([2, 2], 2), []);
		assert.deepEqual(toggleAdScheduleDay([4, 4], 1), [1, 4]);
	});
});
