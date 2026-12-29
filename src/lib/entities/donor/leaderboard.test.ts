import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildPublicDonorLeaderboard,
	buildPublicListeningLeaderboard,
	formatRubAmount,
	type RawListeningLeaderboardRow
} from '$lib/entities/donor/leaderboard';

describe('buildPublicDonorLeaderboard', () => {
	it('respects showInDonorsList, showDonationAmount, and anonymizes deleted accounts', () => {
		const board = buildPublicDonorLeaderboard(
			[
				{
					donorKey: 'uuid-1',
					userId: 'u1',
					userName: 'Алиса',
					userImage: 'https://cdn.example.com/alice.webp',
					userCustomAvatar: 'https://cdn.example.com/alice-custom.webp',
					showInDonorsList: true,
					showDonationAmount: true,
					isLifetime: true,
					totalRub: 5000,
					donationsCount: 3,
					lastDonationAt: new Date('2026-11-20T10:00:00Z')
				},
				{
					donorKey: 'uuid-2',
					userId: 'u2',
					userName: 'Боб',
					userImage: null,
					showInDonorsList: false,
					showDonationAmount: true,
					isLifetime: false,
					totalRub: 9000,
					donationsCount: 2,
					lastDonationAt: new Date('2026-11-21T10:00:00Z')
				},
				{
					donorKey: 'uuid-3',
					userId: 'u3',
					userName: 'Виктор',
					userImage: null,
					showInDonorsList: true,
					showDonationAmount: false,
					isLifetime: false,
					totalRub: 3000,
					donationsCount: 1,
					lastDonationAt: new Date('2026-11-22T10:00:00Z')
				},
				{
					donorKey: 'uuid-4',
					userId: null,
					userName: null,
					userImage: null,
					showInDonorsList: null,
					showDonationAmount: null,
					isLifetime: null,
					totalRub: 1500,
					donationsCount: 2,
					lastDonationAt: new Date('2026-11-19T10:00:00Z')
				}
			],
			'all',
			50
		);

		assert.equal(board.totalDonorsCount, 4);
		assert.equal(board.hiddenDonorsCount, 1);
		assert.equal(board.donors.length, 3);
		assert.equal(board.kind, 'donations');

		assert.equal(board.donors[0].rank, 1);
		assert.equal(board.donors[0].displayName, 'Алиса');
		assert.equal(board.donors[0].amountRub, 5000);
		assert.equal(board.donors[0].isLifetime, true);
		assert.equal(board.donors[0].avatar, 'https://cdn.example.com/alice-custom.webp');

		assert.equal(board.donors[1].rank, 2);
		assert.equal(board.donors[1].displayName, 'Виктор');
		assert.equal(board.donors[1].amountRub, null);

		assert.equal(board.donors[2].rank, 3);
		assert.equal(board.donors[2].displayName, 'Анонимный слушатель');
		assert.equal(board.donors[2].isAnonymous, true);
		assert.equal(board.donors[2].amountRub, null);
		assert.ok(!board.donors[2].entryId.includes('uuid-4'));
	});

	it('supports a limited and an unlimited leaderboard', () => {
		const rows = Array.from({ length: 120 }, (_, i) => ({
			donorKey: `uuid-${i}`,
			userId: `u${i}`,
			userName: `Донатер ${i}`,
			userImage: null,
			showInDonorsList: true,
			showDonationAmount: false,
			isLifetime: false,
			totalRub: 10_000 - i,
			donationsCount: 1,
			lastDonationAt: new Date('2026-11-20T10:00:00Z')
		}));

		const limited = buildPublicDonorLeaderboard(rows, 'all', 10);
		assert.equal(limited.donors.length, 10);
		assert.equal(limited.donors[9].rank, 10);
		assert.equal(limited.totalDonorsCount, 120);

		const unlimited = buildPublicDonorLeaderboard(rows, 'all', null);
		assert.equal(unlimited.donors.length, 120);
		assert.equal(unlimited.donors[119].rank, 120);
	});

	it('formats rub amounts cleanly', () => {
		assert.match(formatRubAmount(12500), /^12[\s\u00a0]500 ₽$/);
	});
});

function listeningRow(
	overrides: Partial<RawListeningLeaderboardRow> = {}
): RawListeningLeaderboardRow {
	return {
		userId: 'u1',
		userName: 'Алиса',
		userImage: null,
		showInDonorsList: true,
		isLifetime: false,
		listeningSeconds: 3600,
		listeningStreak: 2,
		maxListeningStreak: 4,
		...overrides
	};
}

describe('buildPublicListeningLeaderboard', () => {
	it('ranks by listening time, hides opted-out users and skips zero time', () => {
		const board = buildPublicListeningLeaderboard(
			[
				listeningRow({ userId: 'u1', userName: 'Алиса', listeningSeconds: 7200 }),
				listeningRow({
					userId: 'u2',
					userName: 'Боб',
					listeningSeconds: 10_000,
					showInDonorsList: false
				}),
				listeningRow({
					userId: 'u3',
					userName: 'Виктор',
					listeningSeconds: 5000,
					listeningStreak: 5,
					maxListeningStreak: 10
				}),
				listeningRow({
					userId: 'u4',
					userName: 'Ноль',
					listeningSeconds: 0,
					listeningStreak: 0,
					maxListeningStreak: 0
				})
			],
			'listening',
			50
		);

		assert.equal(board.kind, 'listening');
		assert.equal(board.totalDonorsCount, 3);
		assert.equal(board.hiddenDonorsCount, 1);
		assert.deepEqual(
			board.donors.map((donor) => [donor.userId, donor.rank, donor.listeningSeconds]),
			[
				['u1', 1, 7200],
				['u3', 2, 5000]
			]
		);
		assert.equal(board.donors[0].listeningStreak, 2);
		assert.equal(board.donors[0].maxListeningStreak, 4);
	});

	it('ranks streaks by current series with the record as tie-breaker', () => {
		const board = buildPublicListeningLeaderboard(
			[
				listeningRow({ userId: 'u1', listeningStreak: 2, maxListeningStreak: 2 }),
				listeningRow({ userId: 'u2', listeningStreak: 5, maxListeningStreak: 5 }),
				listeningRow({ userId: 'u3', listeningStreak: 5, maxListeningStreak: 8 }),
				listeningRow({
					userId: 'u4',
					listeningStreak: 0,
					maxListeningStreak: 3,
					listeningSeconds: 7200
				})
			],
			'streaks',
			50
		);

		assert.equal(board.kind, 'streaks');
		assert.deepEqual(
			board.donors.map((donor) => donor.userId),
			['u3', 'u2', 'u1', 'u4']
		);
		assert.equal(board.donors[0].maxListeningStreak, 8);
		assert.equal(board.donors[3].listeningSeconds, 7200);
	});

	it('applies the limit only to visible entries', () => {
		const board = buildPublicListeningLeaderboard(
			[
				listeningRow({ userId: 'hidden', listeningSeconds: 20_000, showInDonorsList: false }),
				listeningRow({ userId: 'u1', listeningSeconds: 10_000 }),
				listeningRow({ userId: 'u2', listeningSeconds: 9_000 }),
				listeningRow({ userId: 'u3', listeningSeconds: 8_000 })
			],
			'listening',
			2
		);

		assert.deepEqual(
			board.donors.map((donor) => [donor.userId, donor.rank]),
			[
				['u1', 1],
				['u2', 2]
			]
		);
		assert.equal(board.hiddenDonorsCount, 1);
	});
});

describe('anonymous public tops', () => {
	it('includes explicitly anonymous participants without identifying data', () => {
		const donations = buildPublicDonorLeaderboard(
			[
				{
					donorKey: 'uuid-anon',
					userId: 'u-anon',
					userName: 'Секретное имя',
					userImage: 'https://cdn.example.com/secret.webp',
					showInDonorsList: false,
					anonymousInDonorsList: true,
					showDonationAmount: true,
					isLifetime: true,
					totalRub: 5000,
					donationsCount: 3,
					lastDonationAt: new Date('2026-11-20T10:00:00Z')
				}
			],
			'all',
			50
		);
		assert.equal(donations.hiddenDonorsCount, 0);
		const donor = donations.donors[0];
		assert.equal(donor.displayName, 'Аноним');
		assert.equal(donor.avatar, null);
		assert.equal(donor.amountRub, null);
		assert.equal(donor.isAnonymous, true);
		assert.equal(donor.isAnonymousInTops, true);
		assert.equal(donor.isLifetime, false);

		const listening = buildPublicListeningLeaderboard(
			[
				listeningRow({
					userId: 'u-anon',
					userName: 'Секретное имя',
					showInDonorsList: false,
					anonymousInDonorsList: true,
					isLifetime: true
				})
			],
			'listening',
			50
		);
		assert.equal(listening.hiddenDonorsCount, 0);
		assert.equal(listening.donors[0].displayName, 'Аноним');
		assert.equal(listening.donors[0].avatar, null);
		assert.equal(listening.donors[0].isAnonymousInTops, true);
		assert.equal(listening.donors[0].isLifetime, false);
	});
});
