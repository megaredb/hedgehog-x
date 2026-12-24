import { createHash } from 'node:crypto';

export const BOOKS_CACHE_CONTROL = 'public, max-age=0, must-revalidate';

/** Weak validator over the exact response body, so any likes/title change invalidates it. */
export function computeBooksEtag(payloadString: string): string {
	return `W/"${createHash('sha1').update(payloadString).digest('hex')}"`;
}

/** 304 when If-None-Match matches the body ETag, otherwise 200 JSON; both revalidate. */
export function createBooksConditionalResponse(payloadString: string, request: Request): Response {
	const etag = computeBooksEtag(payloadString);
	if (request.headers.get('if-none-match') === etag) {
		return new Response(null, {
			status: 304,
			headers: {
				ETag: etag,
				'Cache-Control': BOOKS_CACHE_CONTROL
			}
		});
	}

	return new Response(payloadString, {
		status: 200,
		headers: {
			'Content-Type': 'application/json',
			ETag: etag,
			'Cache-Control': BOOKS_CACHE_CONTROL
		}
	});
}
