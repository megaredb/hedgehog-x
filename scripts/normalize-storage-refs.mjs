/**
 * Collects every media object key referenced anywhere in the database before
 * scripts/normalize-storage.mjs is allowed to delete stale objects.
 *
 * The scan is intentionally schema-agnostic (information_schema) and fail-closed:
 * any missing table or failed column query must abort deletion instead of risking
 * removal of an object that a snapshot, notification or media catalogue still uses.
 */

const MEDIA_URL_PREFIX = '/api/media/';
const TRACKED_ROOT_PREFIXES = ['chapters/', 'volumes/', 'legacy/'];

/** Tables that must be present before a reference scan can be considered complete. */
export const REQUIRED_REFERENCE_TABLES = [
	'books',
	'volumes',
	'chapters',
	'chapter_audio_versions',
	'illustrations',
	'broadcasts',
	'broadcast_items',
	'broadcast_messages',
	'broadcast_stickers',
	'broadcast_gifs',
	'notifications',
	'telegram_deliveries',
	'translators',
	'user',
	'site_pages',
	'site_settings',
	'media_assets'
];

/**
 * @param {unknown} value
 * @returns {string | null}
 */
export function mediaKeyFromString(value) {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	if (!trimmed) return null;
	let pathname;
	if (/^https?:\/\//i.test(trimmed)) {
		try {
			pathname = new URL(trimmed).pathname;
		} catch {
			return null;
		}
	} else {
		pathname = trimmed.replace(/[?#].*$/, '');
	}
	let relative = '';
	if (pathname.startsWith(MEDIA_URL_PREFIX)) {
		relative = pathname.slice(MEDIA_URL_PREFIX.length);
	} else {
		relative = pathname.replace(/^\/+/, '');
	}
	if (!TRACKED_ROOT_PREFIXES.some((prefix) => relative.startsWith(prefix))) return null;
	try {
		return decodeURIComponent(relative);
	} catch {
		return relative;
	}
}

/**
 * Adds all storage keys found in a scalar, JSON string, array or object.
 * @param {unknown} value
 * @param {Set<string>} out
 */
export function addReferencedKeys(value, out) {
	if (typeof value === 'string') {
		const trimmed = value.trim();
		if (!trimmed) return;
		if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
			try {
				addReferencedKeys(JSON.parse(trimmed), out);
				return;
			} catch {
				// Not valid JSON: fall through to plain text extraction.
			}
		}
		const direct = mediaKeyFromString(trimmed);
		if (direct) out.add(direct);
		const normalized = trimmed.replaceAll('\\/', '/');
		for (const match of normalized.matchAll(/\/api\/media\/[^\s"'<>\\]+/g)) {
			const key = mediaKeyFromString(match[0]);
			if (key) out.add(key);
		}
		for (const match of normalized.matchAll(/https?:\/\/[^\s"'<>\\]+/g)) {
			const key = mediaKeyFromString(match[0]);
			if (key) out.add(key);
		}
		return;
	}
	if (Array.isArray(value)) {
		for (const item of value) addReferencedKeys(item, out);
		return;
	}
	if (value && typeof value === 'object') {
		for (const item of Object.values(value)) addReferencedKeys(item, out);
	}
}

/**
 * @param {Iterable<unknown>} values
 * @returns {Set<string>}
 */
export function collectReferencedKeysFromValues(values) {
	const out = new Set();
	for (const value of values) addReferencedKeys(value, out);
	return out;
}

/**
 * Scans every text/json column of every public table. Throws on any error so the
 * caller can skip deletion (fail-closed) rather than treat missing data as unused.
 * @param {any} sql postgres.js client or transaction
 * @returns {Promise<Set<string>>}
 */
export async function collectReferencedKeys(sql) {
	const columns = await sql`
		select c.table_name, c.column_name
		from information_schema.columns c
		join information_schema.tables t
			on t.table_schema = c.table_schema and t.table_name = c.table_name
		where c.table_schema = 'public'
			and t.table_type = 'BASE TABLE'
			and c.data_type in ('text', 'character varying', 'character', 'jsonb', 'json')
		order by c.table_name, c.ordinal_position
	`;
	if (!Array.isArray(columns) || columns.length === 0) {
		throw new Error('Reference scan returned no public text columns');
	}
	const tables = new Set(columns.map((column) => String(column.table_name)));
	const missing = REQUIRED_REFERENCE_TABLES.filter((table) => !tables.has(table));
	if (missing.length > 0) {
		throw new Error(`Reference scan is incomplete: missing tables ${missing.join(', ')}`);
	}
	const referenced = new Set();
	for (const column of columns) {
		const table = String(column.table_name);
		const name = String(column.column_name);
		const rows = await sql`
			select distinct ${sql(name)}::text as value
			from ${sql(table)}
			where ${sql(name)}::text like '%/api/media/%'
				or ${sql(name)}::text like '%/chapters/%'
				or ${sql(name)}::text like '%/volumes/%'
				or ${sql(name)}::text like '%/legacy/%'
		`;
		for (const row of rows) addReferencedKeys(row.value, referenced);
	}
	// media_assets.key stores the raw storage path (chapters/...), without /api/media/.
	const assetKeys = await sql`select distinct "key" from "media_assets" where "key" is not null`;
	for (const row of assetKeys) addReferencedKeys(row.key, referenced);
	return referenced;
}
