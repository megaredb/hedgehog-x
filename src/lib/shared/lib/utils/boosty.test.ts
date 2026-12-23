import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getBoostyDonateUrl } from '$lib/shared/lib/utils/boosty';

describe('getBoostyDonateUrl', () => {
	it('appends /donate to the Boosty blog URL', () => {
		assert.equal(
			getBoostyDonateUrl('https://boosty.to/hedgehoginc'),
			'https://boosty.to/hedgehoginc/donate'
		);
	});

	it('handles a trailing slash', () => {
		assert.equal(
			getBoostyDonateUrl('https://boosty.to/hedgehoginc/'),
			'https://boosty.to/hedgehoginc/donate'
		);
	});

	it('drops query and hash from the donation link', () => {
		assert.equal(
			getBoostyDonateUrl('https://boosty.to/hedgehoginc?utm_source=test#top'),
			'https://boosty.to/hedgehoginc/donate'
		);
	});

	it('returns an empty string for an empty URL', () => {
		assert.equal(getBoostyDonateUrl('   '), '');
	});
});
