import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SiteSocialLink } from '$lib/shared/types';
import { ABOUT_CARD_CLASS, enabledSocialLinks } from './personCard';

describe('personCard helpers', () => {
	it('treats a missing enabled flag as visible and only false as hidden', () => {
		const links = [
			{ enabled: true, type: 'telegram', url: 'https://t.me/a' },
			{ enabled: false, type: 'discord', url: 'https://discord.gg/b' },
			{ type: 'github', url: 'https://github.com/c' }
		] as SiteSocialLink[];
		assert.deepEqual(
			enabledSocialLinks(links).map((link) => link.url),
			['https://t.me/a', 'https://github.com/c']
		);
		assert.deepEqual(enabledSocialLinks(null), []);
		assert.deepEqual(enabledSocialLinks(undefined), []);
	});

	it('shares the rounded card surface between PersonCard and the author block', () => {
		assert.ok(ABOUT_CARD_CLASS.includes('rounded-2xl'));
	});
});
