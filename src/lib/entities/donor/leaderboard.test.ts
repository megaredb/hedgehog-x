import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPublicDonorLeaderboard, formatRubAmount } from '$lib/entities/donor/leaderboard';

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
