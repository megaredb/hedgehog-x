import { strings } from '$lib/shared/constants';
import { safeInternalPath } from '$lib/shared/lib/utils';

type AuthQueryParams = Pick<URLSearchParams, 'get'>;

export interface AuthQueryError {
	blocked: boolean;
	message: string;
}

/**
 * Resolves the auth return target from the canonical ?from= param or the legacy
 * ?redirect= used by admin pages. Only safe internal paths survive; the auth
 * page itself falls back to homePath to avoid a redirect loop.
 */
export function resolveAuthReturnPath(
	params: AuthQueryParams,
	authPath: string,
	homePath: string
): string {
	const raw = params.get('from') ?? params.get('redirect');
	const safe = safeInternalPath(raw, homePath);
	return safe === authPath ? homePath : safe;
}

function decodeAuthError(raw: string): string {
	let value = raw;
	try {
		value = decodeURIComponent(raw);
	} catch {
		// Keep the raw value when the query param is not valid percent-encoding.
	}
	return value.replace(/^[A-Za-z_]+:\s*/, '');
}

/** Reads OAuth failure params into the auth error modal message. */
export function readAuthQueryError(params: AuthQueryParams): AuthQueryError | null {
	if (params.get('blocked')) {
		return { blocked: true, message: strings.auth.blockedError };
	}
	const err = params.get('error') ?? params.get('error_description');
	if (!err) return null;
	return {
		blocked: false,
		message: err === 'access_denied' ? strings.auth.accessDeniedError : decodeAuthError(err)
	};
}
