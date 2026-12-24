import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
	isReportableMediaUrl,
	normalizeReportedMediaUrl,
	reportUnavailableMedia,
	resetReportedMediaCacheForTests
} from '$lib/shared/lib/media-error-reporter';

describe('media-error-reporter', () => {
	beforeEach(() => {
		resetReportedMediaCacheForTests();
	});

	it('accepts app-relative, same-origin, and known CDN mirror URLs and rejects third-party/data/blob', () => {
		assert.equal(
			isReportableMediaUrl('/api/media/library/a.webp', 'https://hedgehog-inc.one'),
			true
		);
		assert.equal(
			isReportableMediaUrl('https://hedgehog-inc.one/img/cover.webp', 'https://hedgehog-inc.one'),
			true
		);
		assert.equal(
			isReportableMediaUrl(
				'https://files.hedgehog-inc.one/library/a.webp',
				'https://hedgehog-inc.one'
			),
			true
		);
		assert.equal(
			isReportableMediaUrl(
				'https://ru-files.hedgehog-inc.one/library/a.webp',
				'https://hedgehog-inc.one'
			),
			true
		);
		assert.equal(
			isReportableMediaUrl(
				'https://cdn.discordapp.com/avatars/1/a.png',
				'https://hedgehog-inc.one'
			),
			false
		);
		assert.equal(
			isReportableMediaUrl('data:image/png;base64,AAA', 'https://hedgehog-inc.one'),
			false
		);
		assert.equal(
			isReportableMediaUrl('blob:https://hedgehog-inc.one/uuid', 'https://hedgehog-inc.one'),
			false
		);
	});

	it('normalizes same-origin URLs to path while preserving external mirror origins', () => {
		assert.equal(
			normalizeReportedMediaUrl(
				'https://hedgehog-inc.one/api/media/library/a.webp',
				'https://hedgehog-inc.one'
			),
			'/api/media/library/a.webp'
		);
		assert.equal(
			normalizeReportedMediaUrl(
				'https://files.hedgehog-inc.one/library/a.webp',
				'https://hedgehog-inc.one'
			),
			'https://files.hedgehog-inc.one/library/a.webp'
		);
	});

	it('reports unavailable media once per session and suppresses reports when offline', () => {
		const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
		const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
			calls.push({
				url: String(input),
				body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
			});
			return new Response(JSON.stringify({ ok: true }), { status: 200 });
		}) as typeof fetch;

		const offlineResult = reportUnavailableMedia(
			{ kind: 'image', originalUrl: '/api/media/library/missing.webp' },
			{
				fetchImpl: mockFetch,
				origin: 'https://hedgehog-inc.one',
				pathname: '/books/1',
				offline: true
			}
		);
		assert.equal(offlineResult, false);
		assert.equal(calls.length, 0);

		const first = reportUnavailableMedia(
			{
				kind: 'image',
				originalUrl: '/api/media/library/missing.webp',
				attemptedUrls: [
					'https://files.hedgehog-inc.one/library/missing.webp',
					'/api/media/library/missing.webp'
				],
				reason: 'Все зеркала не ответили'
			},
			{
				fetchImpl: mockFetch,
				origin: 'https://hedgehog-inc.one',
				pathname: '/books/1',
				offline: false
			}
		);
		const duplicate = reportUnavailableMedia(
			{ kind: 'image', originalUrl: '/api/media/library/missing.webp' },
			{
				fetchImpl: mockFetch,
				origin: 'https://hedgehog-inc.one',
				pathname: '/books/2',
				offline: false
			}
		);

		assert.equal(first, true);
		assert.equal(duplicate, false);
		assert.equal(calls.length, 1);
		assert.equal(calls[0].url, '/api/client-errors');
		assert.equal(calls[0].body.source, 'media');
		assert.equal(calls[0].body.method, 'IMAGE');
		assert.equal(calls[0].body.url, '/api/media/library/missing.webp');
		assert.equal(calls[0].body.route, '/books/1');
		assert.ok(
			String(calls[0].body.stack).includes('https://files.hedgehog-inc.one/library/missing.webp')
		);
	});

	it('releases the dedup reservation when the report request fails transiently', async () => {
		let attempts = 0;
		const flakyFetch = (async () => {
			attempts += 1;
			if (attempts === 1) throw new Error('network down');
			return new Response(JSON.stringify({ ok: true }), { status: 200 });
		}) as typeof fetch;
		const deps = {
			fetchImpl: flakyFetch,
			origin: 'https://hedgehog-inc.one',
			pathname: '/books/1',
			offline: false
		};

		assert.equal(
			reportUnavailableMedia(
				{ kind: 'audio', originalUrl: '/api/media/library/chapter.mp3' },
				deps
			),
			true
		);
		await new Promise((resolve) => setTimeout(resolve, 0));
		assert.equal(
			reportUnavailableMedia(
				{ kind: 'audio', originalUrl: '/api/media/library/chapter.mp3' },
				deps
			),
			true
		);
		await new Promise((resolve) => setTimeout(resolve, 0));
		assert.equal(attempts, 2);
		assert.equal(
			reportUnavailableMedia(
				{ kind: 'audio', originalUrl: '/api/media/library/chapter.mp3' },
				deps
			),
			false
		);
	});
});
