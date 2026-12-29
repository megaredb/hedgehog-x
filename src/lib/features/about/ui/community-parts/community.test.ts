import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SiteBenefit, SiteLink } from '$lib/shared/types';
import {
	COMMUNITY_BENEFIT_TONE,
	communityBenefitTone,
	enabledCommunityBenefits,
	enabledCommunityLinks
} from './community';

function link(url: string, enabled = true): SiteLink {
	return { enabled, title: 'Канал ' + url, description: 'Описание', url, icon: 'telegram' };
}

function benefit(title: string, icon: SiteBenefit['icon'], enabled = true): SiteBenefit {
	return { enabled, title, description: 'Описание', icon };
}

describe('community helpers', () => {
	it('keeps only enabled links and tolerates missing collections', () => {
		assert.deepEqual(
			enabledCommunityLinks([link('a'), link('b', false), link('c')]).map((item) => item.url),
			['a', 'c']
		);
		assert.deepEqual(enabledCommunityLinks(null), []);
		assert.deepEqual(enabledCommunityLinks(undefined), []);
	});

	it('keeps only enabled benefits', () => {
		const benefits = [
			benefit('Звонок', 'bell'),
			benefit('Чат', 'message', false),
			benefit('Бонусы', 'sparkles')
		];
		assert.deepEqual(
			enabledCommunityBenefits(benefits).map((item) => item.title),
			['Звонок', 'Бонусы']
		);
		assert.deepEqual(enabledCommunityBenefits(null), []);
	});

	it('maps every benefit icon to its tone with a sparkles fallback', () => {
		assert.equal(communityBenefitTone('bell'), COMMUNITY_BENEFIT_TONE.bell);
		assert.equal(communityBenefitTone('message'), COMMUNITY_BENEFIT_TONE.message);
		assert.equal(communityBenefitTone('sparkles'), COMMUNITY_BENEFIT_TONE.sparkles);
		assert.equal(communityBenefitTone('unknown'), COMMUNITY_BENEFIT_TONE.sparkles);
		assert.equal(communityBenefitTone(null), COMMUNITY_BENEFIT_TONE.sparkles);
		assert.equal(communityBenefitTone(undefined), COMMUNITY_BENEFIT_TONE.sparkles);
	});
});
