export interface PasskeyConfigInput {
	allowedHosts?: readonly string[];
	fallbackUrl?: string;
	cookieDomain?: string | null;
	explicitRpId?: string | null;
	extraOrigins?: string | null;
}

export interface PasskeyConfig {
	rpID: string;
	origins: string[];
}

function bareHost(value: string): string | null {
	const trimmed = value.trim().toLowerCase();
	if (!trimmed || trimmed.startsWith('*.')) return null;
	try {
		return new URL(trimmed.includes('://') ? trimmed : 'https://' + trimmed).hostname;
	} catch {
		return null;
	}
}

function isLocalhost(hostname: string): boolean {
	return hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost');
}

/**
 * Builds the WebAuthn RP ID / allowed origins for all site addresses.
 * All current environments use subdomains of one parent (or *.localhost), so
 * a parent-domain RP ID shares one passkey between main and RU mirrors.
 */
export function buildPasskeyConfig(input: PasskeyConfigInput): PasskeyConfig {
	const allowed = input.allowedHosts ?? [];
	let fallback: URL | null = null;
	try {
		if (input.fallbackUrl?.trim()) fallback = new URL(input.fallbackUrl);
	} catch {
		fallback = null;
	}
	const cookieRpId = input.cookieDomain?.trim().replace(/^\.+/, '').toLowerCase() || null;
	const explicit = input.explicitRpId?.trim().toLowerCase() || null;
	const firstAllowed = allowed.map(bareHost).find((host): host is string => Boolean(host));
	const rpID = explicit || cookieRpId || firstAllowed || fallback?.hostname || 'localhost';

	const origins = new Set<string>();
	if (fallback) origins.add(fallback.origin);
	for (const hostPart of allowed) {
		const host = bareHost(hostPart);
		if (!host) continue;
		try {
			const url = new URL(hostPart.includes('://') ? hostPart : 'https://' + hostPart);
			origins.add(url.origin);
		} catch {
			// Ignore malformed host entries.
		}
		if (isLocalhost(host)) {
			try {
				origins.add(new URL('http://' + hostPart.replace(/^https?:\/\//, '')).origin);
			} catch {
				// Ignore malformed host entries.
			}
		}
	}
	if (input.extraOrigins) {
		for (const raw of input.extraOrigins.split(',')) {
			const trimmed = raw.trim();
			if (!trimmed) continue;
			try {
				origins.add(new URL(trimmed).origin);
			} catch {
				// Ignore malformed extra origins.
			}
		}
	}
	return { rpID, origins: [...origins] };
}
