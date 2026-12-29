/**
 * Static Content-Security-Policy allowlists shared by vite.config.ts (build)
 * and hooks.server.ts (runtime additions for env-configured hosts).
 *
 * Keep this module dependency-free: vite.config.ts imports it directly.
 * Only explicit hosts/wildcards inside owned domains are allowed here — never
 * a bare `https:` scheme wildcard in script-src/connect-src.
 */

/** Executable third-party scripts: Umami analytics, Telegram widget, Yandex RTB ads. */
export const CSP_SCRIPT_SOURCES = [
	'self',
	'https://cloud.umami.is',
	'https://telegram.org',
	'https://yandex.ru',
	'https://*.yandex.ru',
	'https://yandex.com',
	'https://verify.yandex.ru',
	'https://yastatic.net',
	'https://*.adfox.ru'
] as const;

/**
 * XHR/fetch/WebSocket/EventSource targets: self, Umami, Telegram widget, Yandex
 * RTB, media mirrors (public playback, offline downloads, TGS fetch), R2
 * presigned multipart uploads and the @tonconnect/ui wallet bridges.
 */
export const CSP_CONNECT_SOURCES = [
	'self',
	'https://cloud.umami.is',
	'https://telegram.org',
	'https://t.me',
	'https://oauth.telegram.org',
	'https://yandex.ru',
	'https://*.yandex.ru',
	'https://yandex.com',
	'https://*.yandex.net',
	'https://yastatic.net',
	'https://*.adfox.ru',
	'https://*.hedgehog-inc.one',
	'https://*.hedgehog-inc.localhost',
	// TonConnect wallet list + bridges used by @tonconnect/ui on /support.
	'https://config.ton.org',
	'https://api-node.bybit.com',
	'https://blitzwallet.cfd',
	'https://bridge.dewallet.pro',
	'https://bridge.mirai.app',
	'https://bridge.tonapi.io',
	'https://bridge.uxuy.me',
	'https://connect.token.im',
	'https://connect.tonhubapi.com',
	'https://dapp.gateio.services',
	'https://go-bridge.tomo.inc',
	'https://sse-bridge.hot-labs.org',
	'https://tc.architecton.su',
	'https://tc.nicegram.app',
	'https://ton-bridge.safepal.com',
	'https://ton-connect-bridge.bgwapi.io',
	'https://ton-connect-bridge.echooo.link',
	'https://ton-connect.mytokenpocket.vip',
	'https://tonbridge.telegram.org',
	'https://tonconnectbridge.mytonwallet.org',
	'https://wallet-bridge.fintopio.com',
	'https://wallet.binance.com',
	'https://walletbot.me',
	'https://web3-bridge.kolo.in',
	'https://www.okx.com'
] as const;

export const CSP_STYLE_SOURCES = [
	'self',
	'unsafe-inline',
	'https://yastatic.net',
	'https://*.adfox.ru'
] as const;

export const CSP_FRAME_SOURCES = [
	'self',
	'https://t.me',
	'https://telegram.org',
	'https://oauth.telegram.org',
	'https://comments.app',
	'https://yandexadexchange.net',
	'https://*.yandexadexchange.net',
	'https://yastatic.net',
	'https://*.yandex.ru',
	'https://*.adfox.ru'
] as const;

export const CSP_EXTERNAL_MEDIA_SOURCES = ['self', 'data:', 'blob:', 'https:'] as const;

export type CspRuntimeEnv = {
	/** Runtime env objects (e.g. `$env/dynamic/*`) expose arbitrary keys. */
	[key: string]: string | null | undefined;
	PUBLIC_UMAMI_HOST?: string | null;
	PUBLIC_UMAMI_HOST_RU?: string | null;
	R2_ACCOUNT_ID?: string | null;
	R2_PUBLIC_URL?: string | null;
	MEDIA_DIRECT_BASE_URL?: string | null;
	PRIMARY_FILES_HOST?: string | null;
	RU_FILES_HOST?: string | null;
};

export function normalizeCspOrigin(raw: string | null | undefined): string | null {
	const value = raw?.trim();
	if (!value) return null;
	try {
		const parsed = new URL(value);
		if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
		return parsed.origin;
	} catch {
		return null;
	}
}

function hostToOrigin(raw: string | null | undefined): string | null {
	const value = raw?.trim();
	if (!value) return null;
	return normalizeCspOrigin(value.includes('://') ? value : 'https://' + value);
}

function unique(values: Iterable<string | null>): string[] {
	return [...new Set([...values].filter((value): value is string => Boolean(value)))];
}

/** Umami hosts configured at runtime (PUBLIC_UMAMI_HOST / PUBLIC_UMAMI_HOST_RU). */
export function configuredUmamiOrigins(envValues: CspRuntimeEnv): string[] {
	return unique([
		normalizeCspOrigin(envValues.PUBLIC_UMAMI_HOST),
		normalizeCspOrigin(envValues.PUBLIC_UMAMI_HOST_RU)
	]);
}

/**
 * Extra connect-src origins for media fetch()/downloads, admin direct-to-R2
 * multipart uploads and runtime-configured CDN mirrors.
 */
export function mediaConnectOrigins(
	envValues: CspRuntimeEnv,
	mirrorHosts: readonly string[] = []
): string[] {
	const accountId = envValues.R2_ACCOUNT_ID?.trim();
	return unique([
		accountId && /^[a-zA-Z0-9-]+$/.test(accountId)
			? `https://${accountId}.r2.cloudflarestorage.com`
			: null,
		normalizeCspOrigin(envValues.R2_PUBLIC_URL),
		normalizeCspOrigin(envValues.MEDIA_DIRECT_BASE_URL),
		hostToOrigin(envValues.PRIMARY_FILES_HOST),
		hostToOrigin(envValues.RU_FILES_HOST),
		...mirrorHosts.map(hostToOrigin)
	]);
}

export type CspSourceAdditions = {
	'script-src'?: readonly string[];
	'connect-src'?: readonly string[];
};

/**
 * Appends runtime origins to the CSP header SvelteKit generated (keeping the
 * nonce intact). Directives that are not listed in `additions` stay untouched.
 */
export function appendCspSources(header: string, additions: CspSourceAdditions): string {
	const directives = header
		.split(';')
		.map((directive) => directive.trim())
		.filter(Boolean);
	const output: string[] = [];
	for (const directive of directives) {
		const tokens = directive.split(/\s+/);
		const name = tokens[0] ?? '';
		const extra = additions[name as keyof CspSourceAdditions];
		if (!extra?.length) {
			output.push(directive);
			continue;
		}
		const present = new Set(tokens);
		for (const source of extra) {
			if (!source || present.has(source)) continue;
			present.add(source);
			tokens.push(source);
		}
		output.push(tokens.join(' '));
	}
	return output.join('; ');
}
