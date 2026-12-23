import { db } from '$lib/features/offline-db';
import type { IndexableType, Table } from 'dexie';

// Extract all table names from Dexie instance
type TableNames = {
	[K in keyof typeof db]: (typeof db)[K] extends Table ? K : never;
}[keyof typeof db];

// Infer entity type for a given table
type TableEntity<TName extends TableNames> =
	(typeof db)[TName] extends Table<infer TEntity> ? TEntity : never;

/**
 * Hydrates server data into local Dexie database.
 *
 * @param tableName Table name key from db instance
 * @param data Data or array of data to insert
 * @param purgeScope Optional purge rule to remove obsolete records
 */
export interface HydrateOptions {
	/**
	 * Allows `purgeScope: 'all'` to delete every local row when the incoming
	 * dataset is empty. Defaults to false: an empty/partial response must never
	 * wipe local data by accident. Use it only after auth/ownership checks.
	 */
	allowEmptyPurge?: boolean;
}

export async function hydrate<TName extends TableNames>(
	tableName: TName,
	data: TableEntity<TName> | TableEntity<TName>[],
	purgeScope?: 'all' | { index: string; values: IndexableType[] },
	options: HydrateOptions = {}
) {
	if (!data) return;

	const items = Array.isArray(data) ? data : [data];
	const table = db[tableName] as unknown as Table<Record<string, unknown>, IndexableType>;
	const pk = table.schema.primKey.keyPath;
	const readKey = (item: Record<string, unknown>): IndexableType =>
		(typeof pk === 'string' ? item[pk] : undefined) as IndexableType;

	// Defense in depth. Empty server payloads are normal for a guest or a partial
	// response; only an explicitly authorized replacement may purge everything.
	if (purgeScope === 'all' && items.length === 0 && !options.allowEmptyPurge) {
		return;
	}

	await db.transaction('rw', table, async () => {
		if (purgeScope === 'all') {
			const existingItems = await table.toArray();
			const newIds = new Set(
				items.map((item) => readKey(item as unknown as Record<string, unknown>))
			);
			const idsToDelete = existingItems
				.filter((item) => !newIds.has(readKey(item)))
				.map((item) => readKey(item));

			if (idsToDelete.length > 0) {
				await table.bulkDelete(idsToDelete);
			}
		} else if (purgeScope && typeof purgeScope === 'object') {
			const { index, values } = purgeScope;
			if (values.length > 0) {
				const existingItems = await table.where(index).anyOf(values).toArray();
				const newIds = new Set(
					items.map((item) => readKey(item as unknown as Record<string, unknown>))
				);
				const idsToDelete = existingItems
					.filter((item) => !newIds.has(readKey(item)))
					.map((item) => readKey(item));

				if (idsToDelete.length > 0) {
					await table.bulkDelete(idsToDelete);
				}
			}
		}

		if (items.length > 0) {
			await table.bulkPut(items as unknown as Record<string, unknown>[]);
		}
	});
}
