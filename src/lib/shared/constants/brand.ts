/**
 * Single source of truth for the product name and page-title formatting.
 * Everything user-visible (titles, meta, og/twitter) must go through these
 * helpers so the brand is never spelled three different ways again.
 */
export const APP_NAME = 'HEDGEHOG.INC';
export const TITLE_SEPARATOR = ' — ';
const ADMIN_SUFFIX = `${APP_NAME} · админка`;

/** Joins non-empty title parts with the single canonical separator. */
export function joinTitle(parts: Array<string | null | undefined>): string {
	return parts
		.map((part) => (part ?? '').trim())
		.filter((part) => part.length > 0)
		.join(TITLE_SEPARATOR);
}

/** Page title: "<section> — HEDGEHOG.INC"; empty section yields the brand alone. */
export function pageTitle(section?: string | null): string {
	return joinTitle([section, APP_NAME]);
}

/** Admin title: "<section> — HEDGEHOG.INC · админка". */
export function adminTitle(section?: string | null): string {
	return joinTitle([section, ADMIN_SUFFIX]);
}
