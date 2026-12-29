import { timingSafeEqual } from 'node:crypto';

/** Constant-time comparison of an `Authorization: Bearer <token>` header. */
export function matchesBearerToken(headerValue: string | null, expectedToken: string): boolean {
	if (!headerValue) return false;
	const expected = Buffer.from(`Bearer ${expectedToken}`, 'utf8');
	const actual = Buffer.from(headerValue, 'utf8');
	return actual.length === expected.length && timingSafeEqual(actual, expected);
}
