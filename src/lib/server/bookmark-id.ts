import { randomUUID } from 'node:crypto';

/**
 * Keep the client id when it belongs to the current user. A guest bookmark can
 * carry an id already owned by another account; in that case issue a fresh id
 * instead of aborting the whole sync transaction with a primary-key conflict.
 */
export function resolveBookmarkId(id: string, ownIds: ReadonlySet<string>): string {
	return ownIds.has(id) ? id : randomUUID();
}
