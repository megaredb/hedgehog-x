import { requireUiBoardAccess } from '$lib/server/ui-board-access';
import type { LayoutServerLoad } from './$types';

/**
 * The dev UI board shows real admin pages in iframes, so the whole /dev/ui-board
 * subtree is admin-only (admin/author). Guests and regular users get the same 404
 * as a missing page. Production keeps the dev-only 404 for everyone.
 */
export const load: LayoutServerLoad = ({ locals }) => {
	requireUiBoardAccess(locals);
	return {};
};
