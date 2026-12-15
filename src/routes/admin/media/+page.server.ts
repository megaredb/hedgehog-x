import { requireAdmin } from '$lib/server/admin';
import { getS3Client, isR2DeleteAllowed } from '$lib/server/storage/r2';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const admin = requireAdmin(locals);
	const fullAdmin = admin.role === 'admin';
	return {
		isFullAdmin: fullAdmin,
		hasR2: Boolean(getS3Client()),
		deleteAllowed: getS3Client() ? isR2DeleteAllowed() : true
	};
};
