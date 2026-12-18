import { randomUUID } from 'node:crypto';

/**
 * Keep the client's bookmark id unless another user already owns it in the
 * database; only on a cross-account id collision issue a fresh UUID instead of
 * aborting the sync transaction with a primary-key conflict.
 */
export function resolveBookmarkId(id: string, foreignIds: ReadonlySet<string>): string {
	return foreignIds.has(id) ? randomUUID() : id;
}
