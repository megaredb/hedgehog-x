import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { registerSvelteKitEnvHooks } from './test-env-hooks';

registerSvelteKitEnvHooks();

type RouteHandler = (event: never) => Promise<Response>;

function postEvent(path: string, body: string, user: Record<string, unknown> | null = null) {
	return {
		locals: { user },
		request: new Request('https://example.test' + path, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body
		})
	};
}

const admin = { id: 'api-json-test-admin', role: 'admin' };
const user = { id: 'api-json-test-user', role: 'user' };

describe('shared JSON body contract in routes', () => {
	it('returns the envelope for malformed JSON without touching the database', async () => {
		const { POST } = (await import('./clips/+server')) as unknown as { POST: RouteHandler };
		const response = await POST(postEvent('/api/clips', '{broken', admin) as never);
		assert.equal(response.status, 400);
		assert.deepEqual(await response.json(), {
			code: 'invalid_json',
			message: 'Некорректный JSON',
			error: 'Некорректный JSON'
		});
	});

	it('rejects non-object JSON with the schema message', async () => {
		const { POST } = (await import('./clips/+server')) as unknown as { POST: RouteHandler };
		const response = await POST(postEvent('/api/clips', '[]', admin) as never);
		assert.equal(response.status, 400);
		assert.deepEqual(await response.json(), {
			code: 'invalid_body',
			message: 'Некорректный запрос',
			error: 'Некорректный запрос'
		});
	});

	it('keep thrown route errors as HttpError with message, error and code', async () => {
		const { POST } = (await import('./push/unsubscribe/+server')) as unknown as {
			POST: RouteHandler;
		};
		await assert.rejects(
			() => POST(postEvent('/api/push/unsubscribe', '{broken', user) as never),
			(error: { status?: number; body?: Record<string, unknown> }) => {
				assert.equal(error.status, 400);
				assert.deepEqual(error.body, {
					code: 'invalid_json',
					message: 'Некорректный JSON',
					error: 'Некорректный JSON'
				});
				return true;
			}
		);
	});

	it('keeps domain validation after parsing (wallet address)', async () => {
		const { POST } = (await import('./user/wallets/+server')) as unknown as {
			POST: RouteHandler;
		};
		const response = await POST(
			postEvent('/api/user/wallets', JSON.stringify({ address: 'not-a-wallet' }), user) as never
		);
		assert.equal(response.status, 400);
		assert.deepEqual(await response.json(), {
			code: 'invalid_address',
			message: 'Некорректный TON-адрес',
			error: 'Некорректный TON-адрес'
		});
	});

	it('applies custom object errors for notification settings', async () => {
		const { POST } = (await import('./notifications/settings/+server')) as unknown as {
			POST: RouteHandler;
		};
		await assert.rejects(
			() => POST(postEvent('/api/notifications/settings', '[]', user) as never),
			(error: { status?: number; body?: Record<string, unknown> }) => {
				assert.equal(error.status, 400);
				assert.equal(error.body?.code, 'invalid_body');
				assert.equal(error.body?.message, 'Ожидается JSON');
				assert.equal(error.body?.error, 'Ожидается JSON');
				return true;
			}
		);
	});

	it('returns 401 before parsing for anonymous requests', async () => {
		const { POST } = (await import('./notifications/read/+server')) as unknown as {
			POST: RouteHandler;
		};
		await assert.rejects(
			() => POST(postEvent('/api/notifications/read', '{broken', null) as never),
			(error: { status?: number }) => {
				assert.equal(error.status, 401);
				return true;
			}
		);
	});
});
