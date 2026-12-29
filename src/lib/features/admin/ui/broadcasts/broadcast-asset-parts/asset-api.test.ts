import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildBroadcastAssetBody,
	postBroadcastAssetAction,
	postBroadcastAssetForm
} from './asset-api';

describe('broadcast asset request bodies', () => {
	it('puts action, all fields and an optional file into FormData', () => {
		const file = new File(['sticker-bytes'], 'sticker.webp', { type: 'image/webp' });
		const body = buildBroadcastAssetBody({
			action: 'uploadSticker',
			fields: { packId: 'pack-1', title: 'Кошки' },
			file
		});
		assert.equal(body.get('action'), 'uploadSticker');
		assert.equal(body.get('packId'), 'pack-1');
		assert.equal(body.get('title'), 'Кошки');
		assert.equal(body.get('file'), file);
	});

	it('omits the file key when there is no upload', () => {
		const body = buildBroadcastAssetBody({ action: 'addEmoji', fields: { emoji: '🔥' } });
		assert.equal(body.has('file'), false);
		assert.equal(body.get('emoji'), '🔥');
	});
});

describe('broadcast asset responses', () => {
	function withFetch(
		response: { ok: boolean; payload: unknown },
		run: () => Promise<void>
	): Promise<void> {
		const doFetch = async () =>
			({
				ok: response.ok,
				json: async () => response.payload
			}) as Response;
		globalThis.fetch = doFetch as typeof fetch;
		return run();
	}

	it('returns the response status and parsed payload', async () => {
		await withFetch({ ok: false, payload: { message: 'Нельзя' } }, async () => {
			const result = await postBroadcastAssetForm(new FormData());
			assert.equal(result.ok, false);
			assert.equal(result.payload?.message, 'Нельзя');
		});
	});

	it('throws the server message for a failed action', async () => {
		await withFetch({ ok: false, payload: { message: 'Нельзя' } }, async () => {
			await assert.rejects(() => postBroadcastAssetAction(new FormData()), /Нельзя/);
		});
	});

	it('uses the fallback message when the payload has no message', async () => {
		await withFetch({ ok: false, payload: null }, async () => {
			await assert.rejects(
				() => postBroadcastAssetAction(new FormData()),
				/Не удалось выполнить запрос/
			);
		});
	});

	it('returns the payload on success', async () => {
		await withFetch({ ok: true, payload: { queued: false } }, async () => {
			assert.deepEqual(await postBroadcastAssetAction(new FormData()), { queued: false });
		});
	});
});
