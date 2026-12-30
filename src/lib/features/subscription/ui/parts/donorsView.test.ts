import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	donationWord,
	donorSecondaryLine,
	formatListeningHours,
	formatStreakDays,
	medalAccent,
	podiumOrderClass,
	podiumPedestalClass,
	splitDonors
} from './donorsView';
import { leaderboardPremiumIds, type PublicDonorEntry } from '$lib/entities/donor';

describe('donationWord', () => {
	it('uses Russian plural forms for donation counts', () => {
		assert.equal(donationWord(1), 'донат');
		assert.equal(donationWord(2), 'доната');
		assert.equal(donationWord(5), 'донатов');
		assert.equal(donationWord(21), 'донат');
		assert.equal(donationWord(111), 'донатов');
	});
});

describe('podium helpers', () => {
	it('maps the first three ranks to distinct accents and pedestal sizes', () => {
		assert.match(medalAccent(1), /warning/);
		assert.match(medalAccent(2), /slate/);
		assert.match(medalAccent(3), /orange/);
		assert.match(medalAccent(9), /orange/);
		assert.equal(podiumOrderClass(1), 'sm:order-2');
		assert.equal(podiumOrderClass(2), 'sm:order-1');
		assert.equal(podiumOrderClass(3), 'sm:order-3');
		assert.match(podiumPedestalClass(1), /\bh-16\b/);
		assert.match(podiumPedestalClass(2), /\bh-10\b/);
		assert.match(podiumPedestalClass(3), /\bh-6\b/);
	});
});

describe('splitDonors', () => {
	it('splits podium donors from the rest without mutating the input', () => {
		const donors = ['first', 'second', 'third', 'fourth', 'fifth'];
		const { topThree, rest } = splitDonors(donors);
		assert.deepEqual(topThree, ['first', 'second', 'third']);
		assert.deepEqual(rest, ['fourth', 'fifth']);
		assert.deepEqual(donors, ['first', 'second', 'third', 'fourth', 'fifth']);
		assert.deepEqual(splitDonors([]), { topThree: [], rest: [] });
	});
});

describe('leaderboard statistics formatting', () => {
	it('formats listening hours with one decimal in ru-RU', () => {
		assert.equal(formatListeningHours(0), '0 ч');
		assert.equal(formatListeningHours(3600), '1 ч');
		assert.equal(formatListeningHours(5432), '1,5 ч');
	});

	it('uses Russian plural forms for streaks', () => {
		assert.equal(formatStreakDays(1), '1 день');
		assert.equal(formatStreakDays(2), '2 дня');
		assert.equal(formatStreakDays(5), '5 дней');
	});

	const entry: PublicDonorEntry = {
		rank: 1,
		entryId: 'donor-1-u1',
		userId: 'u1',
		displayName: 'Алиса',
		avatar: null,
		isAnonymous: false,
		isLifetime: false,
		amountRub: 100,
		donationsCount: 2,
		lastDonationAt: null,
		listeningSeconds: 3660,
		listeningStreak: 3,
		maxListeningStreak: 10
	};

	it('shows listening hours and streak in the donations tab', () => {
		assert.equal(donorSecondaryLine(entry, 'donations'), '2 доната · 1 ч · серия 3 дня');
	});

	it('does not invent listening stats for anonymized deleted accounts', () => {
		assert.equal(
			donorSecondaryLine(
				{
					...entry,
					userId: null,
					isAnonymous: true,
					listeningSeconds: 0,
					listeningStreak: 0,
					maxListeningStreak: 0
				},
				'donations'
			),
			'2 доната'
		);
	});

	it('hides all secondary details for an explicitly anonymous top participant', () => {
		assert.equal(
			donorSecondaryLine({ ...entry, isAnonymous: true, isAnonymousInTops: true }, 'donations'),
			'Данные скрыты'
		);
		assert.equal(
			donorSecondaryLine({ ...entry, isAnonymous: true, isAnonymousInTops: true }, 'listening'),
			'Данные скрыты'
		);
	});

	it('shows the remaining metrics for the listening and streak tabs', () => {
		assert.equal(donorSecondaryLine(entry, 'listening'), 'серия 3 дня · рекорд 10 дней');
		assert.equal(donorSecondaryLine(entry, 'streaks'), '1 ч · рекорд 10 дней');
	});
});

describe('leaderboard premium badges', () => {
	it('separates active lifetime members from ordinary premium members', () => {
		const summaries = new Map([
			['lifetime', { active: true, isLifetime: true }],
			['premium', { active: true, isLifetime: false }],
			['expired', { active: false, isLifetime: false }],
			['blockedLifetime', { active: false, isLifetime: true }]
		]);

		assert.deepEqual(
			leaderboardPremiumIds(summaries, [
				'lifetime',
				'premium',
				'expired',
				'blockedLifetime',
				'missing'
			]),
			{ premiumUserIds: ['lifetime', 'premium'], premiumLifetimeUserIds: ['lifetime'] }
		);
	});
});
