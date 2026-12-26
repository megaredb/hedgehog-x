// Page-level compositions that intentionally compose widgets.
//
// FSD keeps page orchestrators above widgets: pages -> widgets -> features -> entities -> shared.
// Most pages live in src/routes as thin adapters, but the shared/admin page shells, their tab
// sections and dialogs still live next to their feature models under src/lib/features/**/ui.
// This manifest pins those files as the "pages" layer (the same role as src/lib/pages/**), so the
// boundary guard and ESLint allow them to import widgets while all other feature modules stay
// forbidden from importing widgets or pages.
//
// Admin UI is page-level by default: every module under src/lib/features/admin/ui/** is a page
// composition, except the two feature modules that widgets themselves import (toast store and
// media library parts). Adding another shared admin feature that widgets need? Keep it out of
// the page role by adding an exception below.

/** Explicit non-admin page-level compositions (page shells, their tabs and page sections). */
export const PAGE_COMPONENTS = [
	'src/lib/features/volume/ui/BookPage.svelte',
	'src/lib/features/volume/ui/BookVolumePage.svelte',
	'src/lib/features/volume/ui/BooksPage.svelte',
	'src/lib/features/volume/ui/page-parts/BooksCatalogSection.svelte',
	'src/lib/features/volume/ui/page-parts/index.ts',
	'src/lib/features/broadcasts/ui/BroadcastDetailPage.svelte',
	'src/lib/features/broadcasts/ui/BroadcastForm.svelte',
	'src/lib/features/broadcasts/ui/BroadcastCreateFlow.svelte',
	'src/lib/features/broadcasts/ui/BroadcastProgramTab.svelte',
	'src/lib/features/broadcasts/ui/BroadcastsNewPage.svelte',
	'src/lib/features/broadcasts/ui/BroadcastsListPage.svelte',
	'src/lib/features/broadcasts/ui/list-parts/BroadcastCreateDrawer.svelte',
	'src/lib/features/broadcasts/ui/program-parts/BroadcastDetailSidebar.svelte'
];

/** Feature modules under features/admin/ui that stay features (widgets import them directly). */
export const ADMIN_UI_FEATURE_EXCEPTIONS = [
	'src/lib/features/admin/ui/toast.svelte.ts',
	'src/lib/features/admin/ui/shared-parts',
	'src/lib/features/admin/ui/media/media-parts'
];

const PAGE_COMPONENT_SET = new Set(PAGE_COMPONENTS);

/**
 * True when the module belongs to the pages layer even though its path is under features/.
 * @param {string} rel
 * @returns {boolean}
 */
export function isPageComponent(rel) {
	if (PAGE_COMPONENT_SET.has(rel)) return true;
	if (rel.startsWith('src/lib/pages/')) return true;
	if (!rel.startsWith('src/lib/features/admin/ui/')) return false;
	return !ADMIN_UI_FEATURE_EXCEPTIONS.some(
		(exception) => rel === exception || rel.startsWith(exception + '/')
	);
}
