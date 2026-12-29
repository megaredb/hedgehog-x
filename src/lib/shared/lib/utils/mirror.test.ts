import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
	resolveMediaUrl,
	getFallbackMediaUrl,
	isRuHost,
	getMirrorPreference,
	setMirrorPreference,
	getActiveMirrorHost,
	MIRROR_STORAGE_KEY,
	PRIMARY_CDN_HOST,
	RU_CDN_HOST,
	configureMirrors,
	setServerMirrorHostnameResolver,
	configureMediaProxy,
	getMediaUrlCandidates,
	getImageUrlCandidates,
	getPairedMirrorHostname,
	getPairedMirrorUrl
} from '$lib/shared/lib/utils/mirror';
import { DEFAULT_SITE_MIRRORS } from '$lib/shared/types/site';

describe('mirror resolver utility', () => {
	const originalWindow = globalThis.window;
	const originalLocalStorage = globalThis.localStorage;

	// In-memory localStorage mock for node environment
	class MockLocalStorage {
		private store: Record<string, string> = {};

		getItem(key: string): string | null {
			return this.store[key] ?? null;
		}

		setItem(key: string, value: string): void {
			this.store[key] = String(value);
		}

		removeItem(key: string): void {
			delete this.store[key];
		}

		clear(): void {
			this.store = {};
		}
	}

	beforeEach(() => {
		const mockStorage = new MockLocalStorage();
		// @ts-expect-error test mock
		globalThis.localStorage = mockStorage;
	});

	afterEach(() => {
		globalThis.window = originalWindow;
		globalThis.localStorage = originalLocalStorage;
	});

	describe('passthrough behavior for non-CDN or relative URLs', () => {
		it('returns empty string for null, undefined, or empty string', () => {
			assert.equal(resolveMediaUrl(null), '');
			assert.equal(resolveMediaUrl(undefined), '');
			assert.equal(resolveMediaUrl(''), '');
		});

		it('passes through relative URLs unmodified without throwing', () => {
			assert.equal(resolveMediaUrl('/audio/chapter1.mp3'), '/audio/chapter1.mp3');
			assert.equal(resolveMediaUrl('audio/chapter2.mp3'), 'audio/chapter2.mp3');
			assert.equal(resolveMediaUrl('/img/cover.webp'), '/img/cover.webp');
		});

		it('passes through third-party URLs unmodified', () => {
			const external = 'https://cdn.discordapp.com/attachments/123/track.mp3';
			assert.equal(resolveMediaUrl(external, 'primary'), external);
			assert.equal(resolveMediaUrl(external, 'ru'), external);
			assert.equal(resolveMediaUrl(external, 'auto'), external);

			const tg = 'https://t.me/hedgehog_inc/42';
			assert.equal(resolveMediaUrl(tg), tg);
		});

		it('keeps dynamic /api/media/ query URLs (e.g. image resize variants) on app proxy', () => {
			configureMediaProxy(false);
			assert.equal(
				resolveMediaUrl('/api/media/library/a.webp?w=480&f=webp', 'primary'),
				'/api/media/library/a.webp?w=480&f=webp'
			);
			assert.equal(
				resolveMediaUrl('/api/media/library/a.webp?proxy=1', 'ru'),
				'/api/media/library/a.webp?proxy=1'
			);
		});
	});

	describe('preference handling (explicit primary & ru)', () => {
		const primaryUrl = `https://${PRIMARY_CDN_HOST}/books/mushoku/ch1.mp3`;
		const ruUrl = `https://${RU_CDN_HOST}/books/mushoku/ch1.mp3`;

		it('rewrites to RU CDN when preference is "ru"', () => {
			assert.equal(resolveMediaUrl(primaryUrl, 'ru'), ruUrl);
			assert.equal(resolveMediaUrl(ruUrl, 'ru'), ruUrl);
		});

		it('rewrites to primary CDN when preference is "primary"', () => {
			assert.equal(resolveMediaUrl(ruUrl, 'primary'), primaryUrl);
			assert.equal(resolveMediaUrl(primaryUrl, 'primary'), primaryUrl);
		});
	});

	describe('hostname detection (isRuHost) & auto mode', () => {
		const primaryUrl = `https://${PRIMARY_CDN_HOST}/books/overlord/ch1.mp3`;
		const ruUrl = `https://${RU_CDN_HOST}/books/overlord/ch1.mp3`;

		it('detects RU domain when hostname starts with ru.', () => {
			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'ru.hedgehog-inc.one' } };
			assert.equal(isRuHost(), true);
			assert.equal(resolveMediaUrl(primaryUrl, 'auto'), ruUrl);
		});

		it('detects RU domain when hostname ends with .ru', () => {
			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'audiobooks.hedgehog-inc.ru' } };
			assert.equal(isRuHost(), true);
			assert.equal(resolveMediaUrl(primaryUrl, 'auto'), ruUrl);
		});

		it('detects RU domain when hostname includes ru-files', () => {
			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'ru-files.hedgehog-inc.one' } };
			assert.equal(isRuHost(), true);
			assert.equal(resolveMediaUrl(primaryUrl, 'auto'), ruUrl);
		});

		it('resolves to primary CDN when on non-RU domain in auto mode', () => {
			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
			assert.equal(isRuHost(), false);
			assert.equal(resolveMediaUrl(ruUrl, 'auto'), primaryUrl);
			assert.equal(resolveMediaUrl(primaryUrl, 'auto'), primaryUrl);
		});

		it('returns false for isRuHost and defaults safely during SSR (window undefined)', () => {
			// @ts-expect-error simulate SSR
			globalThis.window = undefined;
			assert.equal(isRuHost(), false);
			assert.equal(resolveMediaUrl(ruUrl, 'auto'), primaryUrl);
		});
	});

	describe('preference persistence in localStorage', () => {
		it('defaults to "auto" when nothing is stored', () => {
			assert.equal(getMirrorPreference(), 'auto');
		});

		it('stores and retrieves preference correctly', () => {
			setMirrorPreference('ru');
			assert.equal(globalThis.localStorage.getItem(MIRROR_STORAGE_KEY), 'ru');
			assert.equal(getMirrorPreference(), 'ru');

			setMirrorPreference('primary');
			assert.equal(getMirrorPreference(), 'primary');

			setMirrorPreference('auto');
			assert.equal(getMirrorPreference(), 'auto');
		});

		it('uses stored preference when no preference argument is supplied to resolveMediaUrl', () => {
			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
			const primaryUrl = `https://${PRIMARY_CDN_HOST}/audio/sample.mp3`;
			const ruUrl = `https://${RU_CDN_HOST}/audio/sample.mp3`;

			setMirrorPreference('ru');
			assert.equal(resolveMediaUrl(primaryUrl), ruUrl);

			setMirrorPreference('primary');
			assert.equal(resolveMediaUrl(ruUrl), primaryUrl);
		});
	});

	describe('getActiveMirrorHost', () => {
		it('returns RU CDN host when preference is explicitly "ru"', () => {
			assert.equal(getActiveMirrorHost('ru'), RU_CDN_HOST);
		});

		it('returns primary CDN host when preference is explicitly "primary"', () => {
			assert.equal(getActiveMirrorHost('primary'), PRIMARY_CDN_HOST);
		});

		it('respects auto mode with domain detection', () => {
			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'ru.hedgehog-inc.one' } };
			assert.equal(getActiveMirrorHost('auto'), RU_CDN_HOST);

			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
			assert.equal(getActiveMirrorHost('auto'), PRIMARY_CDN_HOST);
		});

		it('falls back to stored preference when no argument is supplied', () => {
			// @ts-expect-error test mock
			globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
			setMirrorPreference('ru');
			assert.equal(getActiveMirrorHost(), RU_CDN_HOST);

			setMirrorPreference('primary');
			assert.equal(getActiveMirrorHost(), PRIMARY_CDN_HOST);
		});
	});

	describe('getFallbackMediaUrl', () => {
		const primaryUrl = `https://${PRIMARY_CDN_HOST}/audio/track.mp3?token=abc`;
		const ruUrl = `https://${RU_CDN_HOST}/audio/track.mp3?token=abc`;

		it('returns RU mirror for primary CDN URL', () => {
			assert.equal(getFallbackMediaUrl(primaryUrl), ruUrl);
		});

		it('returns primary mirror for RU CDN URL', () => {
			assert.equal(getFallbackMediaUrl(ruUrl), primaryUrl);
		});

		it('returns null for empty, null, undefined, relative, or third-party URLs', () => {
			assert.equal(getFallbackMediaUrl(null), null);
			assert.equal(getFallbackMediaUrl(undefined), null);
			assert.equal(getFallbackMediaUrl(''), null);
			assert.equal(getFallbackMediaUrl('/audio/local.mp3'), null);
			assert.equal(getFallbackMediaUrl('https://example.com/audio.mp3'), null);
		});
	});
});

describe('dynamic mirror configuration', () => {
	afterEach(() => {
		configureMirrors(DEFAULT_SITE_MIRRORS);
	});

	const custom = [
		{
			id: 'eu',
			label: 'EU',
			description: '',
			host: 'eu.example.com',
			enabled: true,
			autoRole: 'default' as const
		},
		{
			id: 'ru2',
			label: 'RU 2',
			description: '',
			host: 'ru2.example.com',
			enabled: true,
			autoRole: 'ru' as const
		},
		{
			id: 'off',
			label: 'Off',
			description: '',
			host: 'off.example.com',
			enabled: false,
			autoRole: 'none' as const
		}
	];

	it('auto uses the default mirror and the RU role on RU hosts', () => {
		configureMirrors(custom);
		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
		assert.equal(getActiveMirrorHost('auto'), 'eu.example.com');
		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'ru.hedgehog-inc.one' } };
		assert.equal(getActiveMirrorHost('auto'), 'ru2.example.com');
	});

	it('uses an explicitly selected enabled custom mirror', () => {
		configureMirrors(custom);
		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
		assert.equal(getActiveMirrorHost('ru2'), 'ru2.example.com');
	});

	it('falls back to auto when preference is disabled or missing', () => {
		configureMirrors(custom);
		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
		assert.equal(getActiveMirrorHost('off'), 'eu.example.com');
		assert.equal(getActiveMirrorHost('deleted-mirror'), 'eu.example.com');
	});

	it('rewrites known mirror hosts to the active custom host', () => {
		configureMirrors(custom);
		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
		assert.equal(
			resolveMediaUrl('https://ru2.example.com/audio/a.mp3', 'eu'),
			'https://eu.example.com/audio/a.mp3'
		);
	});
});

describe('/api/media direct CDN resolution and fallback chain', () => {
	const originalWindow = globalThis.window;

	afterEach(() => {
		configureMirrors(DEFAULT_SITE_MIRRORS);
		configureMediaProxy(false);
		globalThis.window = originalWindow;
	});

	it('resolves /api/media/* directly to the active CDN mirror by default', () => {
		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
		assert.equal(
			resolveMediaUrl('/api/media/audio/ch1.mp3', 'auto'),
			`https://${PRIMARY_CDN_HOST}/audio/ch1.mp3`
		);

		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'ru.dev.hedgehog-inc.one' } };
		assert.equal(
			resolveMediaUrl('/api/media/audio/ch1.mp3', 'auto'),
			`https://${RU_CDN_HOST}/audio/ch1.mp3`
		);
	});

	it('keeps /api/media/* proxied when emergency mediaProxyEnabled is true', () => {
		configureMediaProxy(true);
		assert.equal(resolveMediaUrl('/api/media/audio/ch1.mp3', 'auto'), '/api/media/audio/ch1.mp3');
	});

	it('builds fallback chain: active CDN -> secondary CDN (no site proxy candidates when disabled)', () => {
		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
		assert.deepEqual(getMediaUrlCandidates('/api/media/covers/vol1.webp', 'auto'), [
			`https://${PRIMARY_CDN_HOST}/covers/vol1.webp`,
			`https://${RU_CDN_HOST}/covers/vol1.webp`
		]);
	});

	it('includes /api/media proxy fallback for <img> elements even when mediaProxyEnabled is false', () => {
		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'hedgehog-inc.one' } };
		assert.deepEqual(getImageUrlCandidates('/api/media/library/ill1.webp', 'auto'), [
			`https://${PRIMARY_CDN_HOST}/library/ill1.webp`,
			`https://${RU_CDN_HOST}/library/ill1.webp`,
			'/api/media/library/ill1.webp'
		]);
	});

	it('does not corrupt the dev RU mirror host through a substring match', () => {
		// @ts-expect-error test mock
		globalThis.window = { location: { hostname: 'ru-dev.hedgehog-inc.one' } };
		configureMirrors([
			{
				id: 'primary',
				label: 'Основной',
				description: '',
				host: 'dev-files.hedgehog-inc.one',
				autoRole: 'default',
				enabled: true
			},
			{
				id: 'ru',
				label: 'RU',
				description: '',
				host: 'ru-dev-files.hedgehog-inc.one',
				autoRole: 'ru',
				enabled: true
			}
		]);
		const url = 'https://ru-dev-files.hedgehog-inc.one/mushoku-tensei/track.mp3';
		assert.equal(resolveMediaUrl(url, 'auto'), url);
		assert.equal(
			getFallbackMediaUrl(url),
			'https://dev-files.hedgehog-inc.one/mushoku-tensei/track.mp3'
		);
	});

	it('repairs an already corrupted ru-dev-ru-files URL', () => {
		const broken = 'https://ru-dev-ru-files.hedgehog-inc.one/mushoku-tensei/track.mp3';
		assert.equal(
			resolveMediaUrl(broken, 'auto'),
			'https://ru-dev-files.hedgehog-inc.one/mushoku-tensei/track.mp3'
		);
	});
});

describe('RU hostnames and paired web mirror switching', () => {
	it('recognizes both hyphenated and dotted RU hosts', () => {
		assert.equal(isRuHost('ru-dev.hedgehog-inc.one'), true);
		assert.equal(isRuHost('ru-test.hedgehog-inc.one'), true);
		assert.equal(isRuHost('ru.dev.hedgehog-inc.one'), true);
		assert.equal(isRuHost('ru.test.hedgehog-inc.one'), true);
		assert.equal(isRuHost('ru.files.hedgehog-inc.one'), true);
		assert.equal(isRuHost('ru.umami.hedgehog-inc.one'), true);
		assert.equal(isRuHost('ru-umami.hedgehog-inc.one'), true);
		assert.equal(isRuHost('ru.hedgehog-inc.localhost'), true);
		assert.equal(isRuHost('ru-dev.hedgehog-inc.localhost'), true);
		assert.equal(isRuHost('ru-test.hedgehog-inc.localhost'), true);
		assert.equal(isRuHost('dev.hedgehog-inc.one'), false);
		assert.equal(isRuHost('hedgehog-inc.one'), false);
		assert.equal(getPairedMirrorHostname('ru.dev.hedgehog-inc.one'), 'dev.hedgehog-inc.one');
		assert.equal(getPairedMirrorHostname('ru.test.hedgehog-inc.one'), 'test.hedgehog-inc.one');
	});

	it('uses the request-scoped hostname on SSR when window is unavailable', () => {
		// @ts-expect-error simulate SSR
		globalThis.window = undefined;
		setServerMirrorHostnameResolver(() => 'ru-dev.hedgehog-inc.one');
		try {
			assert.equal(isRuHost(), true);
		} finally {
			setServerMirrorHostnameResolver(null);
		}
	});

	it('maps Main <-> RU mirror hostnames symmetrically across all environments', () => {
		const pairs: Array<[string, string]> = [
			['hedgehog-inc.one', 'ru.hedgehog-inc.one'],
			['dev.hedgehog-inc.one', 'ru-dev.hedgehog-inc.one'],
			['test.hedgehog-inc.one', 'ru-test.hedgehog-inc.one'],
			['hedgehog-inc.localhost', 'ru.hedgehog-inc.localhost'],
			['dev.hedgehog-inc.localhost', 'ru-dev.hedgehog-inc.localhost'],
			['test.hedgehog-inc.localhost', 'ru-test.hedgehog-inc.localhost']
		];
		for (const [main, ru] of pairs) {
			assert.equal(getPairedMirrorHostname(main), ru);
			assert.equal(getPairedMirrorHostname(ru), main);
		}
		assert.equal(getPairedMirrorHostname('localhost'), null);
	});

	it('preserves path, query, and hash when building paired mirror URL', () => {
		assert.equal(
			getPairedMirrorUrl('https://dev.hedgehog-inc.one/books/123?tab=notes#top'),
			'https://ru-dev.hedgehog-inc.one/books/123?tab=notes#top'
		);
		assert.equal(
			getPairedMirrorUrl('https://ru-test.hedgehog-inc.one/settings'),
			'https://test.hedgehog-inc.one/settings'
		);
	});
});
