import { error } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { desc, eq, isNotNull } from 'drizzle-orm';
import { broadcasts, db, volumes } from '$lib/server/db';
import { requireAdmin } from '$lib/server/admin';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!dev) throw error(404, 'Страница не найдена');
	// The board's +page@.svelte resets to the root layout, so the nested
	// +layout.server.ts guard does not run for this leaf route. Keep the same
	// admin-only check here as well; the layout still protects nested pages.
	requireAdmin(locals);
	let sampleBroadcastPath: string | null = null;
	let sampleVolumePath: string | null = null;
	let sampleBookId: string | null = null;
	let sampleVolumeId: string | null = null;
	try {
		const [broadcast] = await db
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(isNotNull(broadcasts.startedAt))
			.orderBy(desc(broadcasts.createdAt))
			.limit(1);
		if (broadcast) sampleBroadcastPath = `/broadcasts/${broadcast.id}`;
		const [volume] = await db
			.select({ id: volumes.id, bookId: volumes.bookId })
			.from(volumes)
			.where(eq(volumes.published, true))
			.orderBy(desc(volumes.createdAt))
			.limit(1);
		if (volume) {
			sampleVolumePath = `/books/${volume.bookId}/${volume.id}`;
			sampleBookId = volume.bookId;
			sampleVolumeId = volume.id;
		}
	} catch {
		// Dev board remains usable if the local database is unavailable.
	}
	return { sampleBroadcastPath, sampleVolumePath, sampleBookId, sampleVolumeId };
};
