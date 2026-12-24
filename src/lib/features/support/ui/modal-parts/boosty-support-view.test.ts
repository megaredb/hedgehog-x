import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BOOSTY_URL } from '$lib/shared/types';
import { boostySupportView } from './boosty-support-view';

describe('boostySupportView', () => {
	it('falls back to the default Boosty page and title', () => {
		const view = boostySupportView({});
		assert.equal(view.displayTitle, 'Boosty');
		assert.equal(view.description, '');
		assert.equal(view.subscribeUrl, DEFAULT_BOOSTY_URL);
		assert.equal(view.donateUrl, `${DEFAULT_BOOSTY_URL}/donate`);
		assert.equal(boostySupportView({ title: '   ', boostyUrl: '  ' }).displayTitle, 'Boosty');
		assert.equal(
			boostySupportView({ title: '   ', boostyUrl: '  ' }).subscribeUrl,
			DEFAULT_BOOSTY_URL
		);
	});

	it('trims the title and description', () => {
		const view = boostySupportView({ title: '  Поддержать  ', description: '  Спасибо!  ' });
		assert.equal(view.displayTitle, 'Поддержать');
		assert.equal(view.description, 'Спасибо!');
	});

	it('derives the donate link from the subscribe URL', () => {
		const view = boostySupportView({
			title: 'Boosty',
			boostyUrl: 'https://boosty.to/hedgehoginc/'
		});
		assert.equal(view.subscribeUrl, 'https://boosty.to/hedgehoginc/');
		assert.equal(view.donateUrl, 'https://boosty.to/hedgehoginc/donate');
		const withQuery = boostySupportView({
			boostyUrl: 'https://boosty.to/hedgehoginc/?utm=board#top'
		});
		assert.equal(withQuery.donateUrl, 'https://boosty.to/hedgehoginc/donate');
	});
});
