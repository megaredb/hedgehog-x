import { fail, redirect, type ServerLoadEvent, type Actions } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastItems, broadcasts } from '$lib/server/db';
import { requireAdmin } from '$lib/server/admin';
import { validateBroadcastScheduledStart } from '$lib/entities/broadcast';
import { parseBroadcastPlaylist } from '$lib/entities/broadcast';
import { parseBroadcastStartDateTime } from '$lib/shared/lib/utils';
import { invalidateActiveBroadcastCache } from '$lib/server/broadcast-state';
import {
	loadAdminBroadcastLibrary,
	loadBroadcastItemSnapshot,
	type BroadcastItemSnapshotValues
} from '$lib/server/broadcast-admin';
import { formBool as bool, formText as text } from '$lib/shared/lib/form';

export const load = async ({ locals }: ServerLoadEvent) => {
	requireAdmin(locals);
	// Program editor: no per-chapter `published` flag yet, so its multiselect keeps drafts.
	return { library: await loadAdminBroadcastLibrary({ includeUnpublished: true }) };
};

export const actions = {
	createBroadcast: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const title = text(form, 'title', 255);
		const description = text(form, 'description', 4000);
		const coverUrl = text(form, 'coverUrl', 1024) || null;
		const parse = parseBroadcastPlaylist(form.get('items'), {
			chapterId: form.get('chapterId'),
			versionId: form.get('versionId')
		});
		if (!parse.ok) {
			return fail(400, {
				error: parse.error === 'empty' ? 'Выберите хотя бы одну главу' : 'Некорректная программа'
			});
		}
		if (!title) return fail(400, { error: 'Укажите название' });
		const scheduledRaw = text(form, 'scheduledStartAt', 64);
		const scheduledIsoRaw = text(form, 'scheduledStartAtIso', 64);
		const scheduledStartAt = parseBroadcastStartDateTime(scheduledRaw, scheduledIsoRaw);
		if (!scheduledStartAt || Number.isNaN(scheduledStartAt.getTime())) {
			return fail(400, { error: 'Укажите корректное время начала' });
		}
		const scheduleError = validateBroadcastScheduledStart(scheduledStartAt);
		if (scheduleError) return fail(400, { error: scheduleError });

		const snapshots: Array<BroadcastItemSnapshotValues & { versionId: string }> = [];
		for (const entry of parse.items) {
			const snapshot = await loadBroadcastItemSnapshot(entry.chapterId, entry.versionId);
			if (!snapshot) return fail(404, { error: 'Глава не найдена' });
			snapshots.push({ ...snapshot, versionId: entry.versionId });
		}
		const first = snapshots[0];
		if (!first) return fail(400, { error: 'Выберите хотя бы одну главу' });

		const createdId = await db.transaction(async (tx) => {
			const [created] = await tx
				.insert(broadcasts)
				.values({
					chapterId: first.chapterId,
					versionId: first.versionId,
					title,
					description,
					coverUrl,
					scheduledStartAt,
					saveRecording: bool(form, 'saveRecording', true),
					publishAfterEnd: bool(form, 'publishAfterEnd', true),
					chatEnabled: bool(form, 'chatEnabled', true),
					createdBy: locals.user?.id ?? null
				})
				.returning({ id: broadcasts.id });
			if (!created) throw new Error('Не удалось создать трансляцию');
			const [firstItem] = await tx
				.insert(broadcastItems)
				.values({ broadcastId: created.id, position: 0, ...first })
				.returning({ id: broadcastItems.id });
			if (!firstItem) throw new Error('Не удалось добавить первую главу');
			for (let index = 1; index < snapshots.length; index += 1) {
				const item = snapshots[index];
				if (!item) continue;
				await tx
					.insert(broadcastItems)
					.values({ broadcastId: created.id, position: index, ...item });
			}
			await tx
				.update(broadcasts)
				.set({ currentItemId: firstItem.id })
				.where(eq(broadcasts.id, created.id));
			return created.id;
		});
		invalidateActiveBroadcastCache(createdId);
		throw redirect(303, '/admin/broadcasts');
	}
} satisfies Actions;

export type AdminBroadcastsNewPageData = Awaited<ReturnType<typeof load>>;
export type AdminBroadcastsNewActionData =
	import('@sveltejs/kit').AwaitedActions<typeof actions> | null;
