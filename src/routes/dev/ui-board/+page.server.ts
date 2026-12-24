import { error } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { desc, eq, isNotNull } from 'drizzle-orm';
import { broadcasts, db, volumes } from '$lib/server/db';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	if (!dev) throw error(404, 'Страница не найдена');
	let sampleBroadcastPath: string | null = null;
	let sampleVolumePath: string | null = null;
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
		if (volume) sampleVolumePath = `/books/${volume.bookId}/${volume.id}`;
	} catch {
		// Dev board remains usable if the local database is unavailable.
	}
	return { sampleBroadcastPath, sampleVolumePath };
};
