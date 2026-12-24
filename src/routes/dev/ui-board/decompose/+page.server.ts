import { requireUiBoardAccess } from '$lib/server/ui-board-access';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	// The page shell resets to the root layout (+page@), so this leaf needs its own guard.
	requireUiBoardAccess(locals);
	return {};
};
