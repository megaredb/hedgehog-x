import { requireUiBoardAccess } from '$lib/server/ui-board-access';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	// +page@ resets to the root layout, so guard the leaf itself (dev-only, admin/author).
	requireUiBoardAccess(locals);
	return { kind: params.kind, id: params.id };
};
