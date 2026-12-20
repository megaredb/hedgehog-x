import { createHash } from 'node:crypto';

export type ErrorLogSource = 'server' | 'client' | 'media';
export type ErrorLogLevel = 'error' | 'warn';

export interface NormalizedErrorLogInput {
	source: ErrorLogSource;
	level: ErrorLogLevel;
	message: string;
	stack: string | null;
	route: string | null;
	url: string | null;
	method: string | null;
	status: number | null;
	userId: string | null;
	userAgent: string | null;
	fingerprint: string;
}

export function scrubSensitiveText(raw: unknown, maxLength = 4000): string {
	const base =
		typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw ?? '');
	const scrubbed = base
		.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [REDACTED]')
		.replace(
			/\b([a-zA-Z0-9_-]*session_(?:token|data)|cookie|set-cookie|authorization)\s*[:=]\s*[^\s;,'"]+/gi,
			'$1=[REDACTED]'
		)
		.replace(
			/([?&](?:token|code|secret|password|passwd|key|auth|signature|state)=)[^&\s#'"]+/gi,
			'$1[REDACTED]'
		)
		.replace(/(postgres(?:ql)?:\/\/)[^@\s/]+@/gi, '$1[REDACTED]@')
		.trim();
	return scrubbed.slice(0, maxLength);
}

export function scrubErrorUrl(rawUrl: unknown, maxLength = 1024): string | null {
	if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
	const trimmed = rawUrl.trim();
	try {
		const parsed = new URL(trimmed, 'https://placeholder.local');
		for (const key of [
			'token',
			'code',
			'secret',
			'password',
			'key',
			'auth',
			'signature',
			'state'
		]) {
			if (parsed.searchParams.has(key)) {
				parsed.searchParams.set(key, 'REDACTED');
			}
		}
		const formatted =
			trimmed.startsWith('http://') || trimmed.startsWith('https://')
				? parsed.toString()
				: `${parsed.pathname}${parsed.search}`;
		return scrubSensitiveText(formatted, maxLength);
	} catch {
		return scrubSensitiveText(trimmed, maxLength);
	}
}

export function buildErrorFingerprint(input: {
	source: ErrorLogSource;
	route: string | null;
	url?: string | null;
	status: number | null;
	message: string;
}): string {
	const basis =
		input.source === 'media'
			? ['media', (input.url ?? input.message).slice(0, 500)].join('|')
			: [
					input.source,
					(input.route ?? '').slice(0, 120),
					String(input.status ?? ''),
					input.message.replace(/\d{6,}/g, '#').slice(0, 300)
				].join('|');
	return createHash('sha256').update(basis).digest('hex');
}

export function normalizeErrorLogInput(raw: {
	source: ErrorLogSource;
	level?: ErrorLogLevel;
	message: unknown;
	stack?: unknown;
	route?: unknown;
	url?: unknown;
	method?: unknown;
	status?: unknown;
	userId?: unknown;
	userAgent?: unknown;
}): NormalizedErrorLogInput | null {
	const message = scrubSensitiveText(raw.message, 1500);
	if (!message) return null;
	const stack = raw.stack ? scrubSensitiveText(raw.stack, 4000) || null : null;
	const route =
		typeof raw.route === 'string' && raw.route.trim()
			? scrubSensitiveText(raw.route.trim(), 255)
			: null;
	const url = scrubErrorUrl(raw.url, 1024);
	const method =
		typeof raw.method === 'string' && raw.method.trim()
			? raw.method.trim().toUpperCase().slice(0, 16)
			: null;
	const rawStatus = Number(raw.status);
	const status =
		Number.isInteger(rawStatus) && rawStatus >= 100 && rawStatus <= 599 ? rawStatus : null;
	const userId =
		typeof raw.userId === 'string' && raw.userId.trim() ? raw.userId.trim().slice(0, 128) : null;
	const userAgent =
		typeof raw.userAgent === 'string' && raw.userAgent.trim()
			? scrubSensitiveText(raw.userAgent.trim(), 512)
			: null;

	return {
		source: raw.source,
		level: raw.level === 'warn' ? 'warn' : 'error',
		message,
		stack,
		route,
		url,
		method,
		status,
		userId,
		userAgent,
		fingerprint: buildErrorFingerprint({ source: raw.source, route, url, status, message })
	};
}
