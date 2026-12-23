import { getS3Client } from '$lib/server/storage/r2';
import { getPendingMomentSubmissionsCount } from '$lib/server/moments';
import { requireAdminLayout } from '$lib/server/admin-access';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	// The only admin guard: guests and non-admins get the same 404 as a missing page.
	const { user, capabilities } = requireAdminLayout(locals);

	const pendingMomentsCount = await getPendingMomentSubmissionsCount().catch(() => 0);

	return {
		user,
		capabilities,
		isAdmin: capabilities.admin,
		isFullAdmin: capabilities.fullAdmin,
		pendingMomentsCount,
		r2Configured: Boolean(getS3Client())
	};
};
