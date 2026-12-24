import { fail } from '@sveltejs/kit';
import { requireFullAdmin } from '$lib/server/admin';
import { setUserTimecodeAccess } from '$lib/server/admin-timecode';

/** Shared `setTimecodeAccess` form action for /admin/users and /admin/moments. */
export async function runSetTimecodeAccessAction(locals: App.Locals, request: Request) {
	requireFullAdmin(locals);
	const form = await request.formData();
	const result = await setUserTimecodeAccess({
		userId: String(form.get('userId') ?? ''),
		timecodeAccess: form.get('timecodeAccess')
	});
	if (!result.ok) return fail(result.status, { error: result.error });
	return { success: true, message: result.message };
}
