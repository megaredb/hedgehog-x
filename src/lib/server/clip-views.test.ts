import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildClipViewerKey, clipViewDayKey } from '$lib/server/clip-views';
import { POST } from '../../routes/api/clips/[id]/view/+server';

describe('clip view helpers', () => {
	it('uses a stable user-scoped viewer key truncated to the column length', () => {
		const userId = 'u'.repeat(100);
		const key = buildClipViewerKey(userId, '1.2.3.4', 'agent');
		assert.ok(key.startsWith('u:'));
		assert.equal(key.length, 80);
		assert.equal(key, buildClipViewerKey(userId, '5.6.7.8', 'other-agent'));
	});

	it('hashes anonymous IP + UA so guests get one view per day without storing raw IP', () => {
		const first = buildClipViewerKey(null, '1.2.3.4', 'UA/1');
		const same = buildClipViewerKey(undefined, '1.2.3.4', 'UA/1');
		const otherUa = buildClipViewerKey(null, '1.2.3.4', 'UA/2');
		const otherIp = buildClipViewerKey(null, '5.6.7.8', 'UA/1');
		assert.equal(first, same);
		assert.notEqual(first, otherUa);
		assert.notEqual(first, otherIp);
		assert.match(first, /^a:[0-9a-f]{40}$/);
		assert.ok(!first.includes('1.2.3.4'));
	});

	it('buckets one view per UTC day', () => {
		assert.equal(clipViewDayKey(new Date('2026-12-23T23:59:59.000Z')), '2026-12-23');
		assert.equal(clipViewDayKey(new Date('2026-12-24T00:00:00.000Z')), '2026-12-24');
		assert.notEqual(
			clipViewDayKey(new Date('2026-12-23T23:59:59.000Z')),
			clipViewDayKey(new Date('2026-12-24T00:00:00.000Z'))
		);
	});
});
describe('POST /api/clips/[id]/view contract', () => {
	it('rejects an oversized clip id before touching the database', async () => {
		const response = await POST({
			params: { id: 'x'.repeat(17) },
			locals: {},
			request: new Request('https://example.test/api/clips/x/view', { method: 'POST' }),
			getClientAddress: () => '127.0.0.1'
		} as never);
		assert.equal(response.status, 404);
		assert.deepEqual(await response.json(), { error: 'Фрагмент не найден' });
		assert.equal(response.headers.get('cache-control'), 'private, no-store');
	});
});
