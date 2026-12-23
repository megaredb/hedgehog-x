import { error, redirect } from '@sveltejs/kit';
import { isAdminRole } from '$lib/server/admin';
import { getS3Client } from '$lib/server/storage/r2';
import { getPendingMomentSubmissionsCount } from '$lib/server/moments';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user) {
		throw redirect(303, '/auth?from=/admin');
	}

	const isAdmin = isAdminRole(locals.user.role);

	// Non-admins get one explicit 403 on every admin route instead of a mix of
	// empty dashboards and raw errors. Admin access is granted out-of-band.
	if (!isAdmin) {
		throw error(403, 'Доступ только для администраторов');
	}

	const pendingMomentsCount = await getPendingMomentSubmissionsCount().catch(() => 0);

	return {
		user: locals.user,
		isAdmin,
		isFullAdmin: locals.user.role === 'admin',
		pendingMomentsCount,
		r2Configured: Boolean(getS3Client())
	};
};
