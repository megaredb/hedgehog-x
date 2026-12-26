import { fail, type Actions, type ServerLoadEvent } from '@sveltejs/kit';
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	chapterMoments,
	broadcastItems,
	broadcastListeners,
	broadcastMessages,
	broadcastReactions,
	broadcastViews,
	broadcasts,
	chapterAudioVersions,
	chapters
} from '$lib/server/db';
import { user } from '$lib/server/db';
import { requireAdmin } from '$lib/server/admin';
import { broadcastLifecycle } from '$lib/server/broadcast-edit-policy';
import { loadBroadcastState } from '$lib/server/broadcast-state';
import {
	actions as communityBroadcastActions,
	loadBroadcastCreationOptions,
	loadBroadcastEditingState
} from '$lib/server/broadcasts-new-page';
import { actions as adminBroadcastCreateActions } from '$lib/server/admin-broadcasts-new-page';
import { loadFeatureSettings, saveFeatureSettings } from '$lib/server/site-settings';
import { deleteFromStorage } from '$lib/server/storage/r2';
import { uploadAndCatalogFile } from '$lib/server/storage/media-catalog';
import { maybeDeleteUnusedBroadcastCover } from '$lib/server/storage/r2-orphans';
import { validateBroadcastScheduledStart } from '$lib/entities/broadcast';
import { parseBroadcastStartDateTime } from '$lib/shared/lib/utils';
import { notifyBroadcastCancelled, notifyBroadcastRescheduled } from '$lib/server/notifications';
import {
	getBroadcastItemsView,
	normalizeBroadcastSearch,
	broadcastSearchPattern,
	resolveBroadcastItem
} from '$lib/entities/broadcast';
import {
	broadcastItemSnapshotsSql,
	broadcastListKindState,
	broadcastSearchCondition
} from '$lib/server/broadcast-list';
import {
	ACTIVE_LISTENER_WINDOW_MS,
	broadcastKind,
	invalidateActiveBroadcastCache,
	markBroadcastEnded,
	markBroadcastStarted,
	publishBroadcast,
	syncBroadcast
} from '$lib/server/broadcasts';
import { loadAdminBroadcastLibrary, loadBroadcastItemSnapshot } from '$lib/server/broadcast-admin';
import { syncDueBroadcasts } from '$lib/server/broadcast-sync';
import { clampPage, pageCount } from '$lib/shared/lib/utils';
import { formBool as bool, formText as text } from '$lib/shared/lib/form';

const PAGE_SIZE = 25;
type BroadcastFilter = 'all' | 'live' | 'scheduled' | 'ended';
const VALID_FILTERS = new Set<string>(['live', 'scheduled', 'ended']);

/**
 * Program duration used by broadcastKind(): the playlist sum when items exist,
 * otherwise the selected voice version (or chapter) duration.
 */
const broadcastProgramDurationSql = sql<number>`coalesce(
	(select sum(${broadcastItems.durationSeconds}) from ${broadcastItems} where ${broadcastItems.broadcastId} = ${broadcasts.id}),
	(select coalesce(${chapterAudioVersions.durationSeconds}, ${chapters.durationSeconds})
		from ${chapters}
		left join ${chapterAudioVersions}
			on ${chapterAudioVersions.chapterId} = ${chapters.id}
			and ${chapterAudioVersions.versionId} = ${broadcasts.versionId}
		where ${chapters.id} = ${broadcasts.chapterId}
		limit 1),
	0
)`;

export const load = async ({ locals, url }: ServerLoadEvent) => {
	requireAdmin(locals);
	const searchQuery = normalizeBroadcastSearch(url.searchParams.get('q'));
	const pattern = broadcastSearchPattern(searchQuery);
	const rawFilter = url.searchParams.get('filter') ?? '';
	const filter: BroadcastFilter = VALID_FILTERS.has(rawFilter)
		? (rawFilter as BroadcastFilter)
		: 'all';

	const searchWhere = pattern ? broadcastSearchCondition(pattern) : undefined;
	const officialEndedCondition = and(
		isNotNull(broadcasts.startedAt),
		isNull(broadcasts.hostUserId),
		sql`${broadcasts.startedAt} + (${broadcastProgramDurationSql}::double precision * interval '1 second') <= now()`
	)!;
	// Mirrors broadcastKind(): official broadcasts end when startedAt + program duration elapses.
	const liveCondition = and(
		isNotNull(broadcasts.startedAt),
		isNull(broadcasts.endedAt),
		or(
			isNotNull(broadcasts.hostUserId),
			sql`${broadcasts.startedAt} + (${broadcastProgramDurationSql}::double precision * interval '1 second') > now()`
		)
	)!;
	const scheduledCondition = and(isNull(broadcasts.startedAt), isNull(broadcasts.endedAt))!;
	const endedCondition = or(isNotNull(broadcasts.endedAt), officialEndedCondition)!;
	const filterWhere =
		filter === 'live'
			? liveCondition
			: filter === 'scheduled'
				? scheduledCondition
				: filter === 'ended'
					? endedCondition
					: undefined;
	const where = and(searchWhere, filterWhere);

	const [[countRow], [statusStats], [viewTotals], [messageTotals]] = await Promise.all([
		db.select({ total: count() }).from(broadcasts).where(where),
		// Status-card counts cover the whole search result, not just the current page.
		db
			.select({
				live: sql<number>`count(*) filter (where ${liveCondition})`,
				scheduled: sql<number>`count(*) filter (where ${scheduledCondition})`,
				ended: sql<number>`count(*) filter (where ${endedCondition})`
			})
			.from(broadcasts)
			.where(searchWhere),
		db
			.select({
				views: count(),
				uniqueViewers: sql<number>`count(distinct (${broadcastViews.broadcastId}, ${broadcastViews.userId}))`
			})
			.from(broadcastViews)
			.innerJoin(broadcasts, eq(broadcasts.id, broadcastViews.broadcastId))
			.where(searchWhere),
		db
			.select({ messages: count() })
			.from(broadcastMessages)
			.innerJoin(broadcasts, eq(broadcasts.id, broadcastMessages.broadcastId))
			.where(searchWhere)
	]);
	const total = Number(countRow?.total ?? 0);
	const currentPage = clampPage(Number(url.searchParams.get('page') ?? 1), total, PAGE_SIZE);

	const rows = await db
		.select({
			id: broadcasts.id,
			title: broadcasts.title,
			description: broadcasts.description,
			coverUrl: broadcasts.coverUrl,
			scheduledStartAt: broadcasts.scheduledStartAt,
			startedAt: broadcasts.startedAt,
			endedAt: broadcasts.endedAt,
			cancelledAt: broadcasts.cancelledAt,
			saveRecording: broadcasts.saveRecording,
			publishAfterEnd: broadcasts.publishAfterEnd,
			chatEnabled: broadcasts.chatEnabled,
			publishedAt: broadcasts.publishedAt,
			hostUserId: broadcasts.hostUserId,
			hostName: user.name,
			versionId: broadcasts.versionId,
			legacyChapterId: broadcasts.chapterId,
			currentItemId: broadcasts.currentItemId,
			playbackPositionSeconds: broadcasts.playbackPositionSeconds,
			playbackUpdatedAt: broadcasts.playbackUpdatedAt,
			playbackPlaying: broadcasts.playbackPlaying,
			items: broadcastItemSnapshotsSql
		})
		.from(broadcasts)
		.leftJoin(user, eq(broadcasts.hostUserId, user.id))
		.where(where)
		.orderBy(desc(broadcasts.scheduledStartAt), desc(broadcasts.id))
		.limit(PAGE_SIZE)
		.offset((currentPage - 1) * PAGE_SIZE);

	const featureSettings = await loadFeatureSettings(true);
	const now = new Date();
	const since = new Date(now.getTime() - ACTIVE_LISTENER_WINDOW_MS);
	const broadcastIds = rows.map((row) => row.id);
	const chapterIds = [
		...new Set(
			rows.flatMap((row) =>
				row.items.length > 0 ? row.items.map((item) => item.chapterId) : [row.legacyChapterId]
			)
		)
	];

	const [viewStats, viewerRows, messageStats, reactionStats, illustrationStats, activePeopleRows] =
		broadcastIds.length > 0
			? await Promise.all([
					db
						.select({
							broadcastId: broadcastViews.broadcastId,
							views: count(),
							uniqueViewers: sql<number>`count(distinct ${broadcastViews.userId})`
						})
						.from(broadcastViews)
						.where(inArray(broadcastViews.broadcastId, broadcastIds))
						.groupBy(broadcastViews.broadcastId),
					db
						.select({
							broadcastId: broadcastViews.broadcastId,
							id: user.id,
							name: user.name
						})
						.from(broadcastViews)
						.innerJoin(user, eq(user.id, broadcastViews.userId))
						.where(inArray(broadcastViews.broadcastId, broadcastIds))
						.groupBy(broadcastViews.broadcastId, user.id, user.name)
						.orderBy(asc(user.name)),
					db
						.select({
							broadcastId: broadcastMessages.broadcastId,
							value: count()
						})
						.from(broadcastMessages)
						.where(inArray(broadcastMessages.broadcastId, broadcastIds))
						.groupBy(broadcastMessages.broadcastId),
					db
						.select({
							broadcastId: broadcastMessages.broadcastId,
							value: count()
						})
						.from(broadcastReactions)
						.innerJoin(broadcastMessages, eq(broadcastMessages.id, broadcastReactions.messageId))
						.where(inArray(broadcastMessages.broadcastId, broadcastIds))
						.groupBy(broadcastMessages.broadcastId),
					chapterIds.length > 0
						? db
								.select({
									chapterId: chapterMoments.chapterId,
									value: count()
								})
								.from(chapterMoments)
								.where(
									and(
										inArray(chapterMoments.chapterId, chapterIds),
										isNotNull(chapterMoments.illustrationId)
									)
								)
								.groupBy(chapterMoments.chapterId)
						: Promise.resolve([]),
					db
						.select({
							broadcastId: broadcastListeners.broadcastId,
							id: user.id,
							name: user.name
						})
						.from(broadcastListeners)
						.innerJoin(user, eq(user.id, broadcastListeners.userId))
						.where(
							and(
								inArray(broadcastListeners.broadcastId, broadcastIds),
								isNull(broadcastListeners.leftAt),
								gt(broadcastListeners.lastSeenAt, since)
							)
						)
						.orderBy(asc(user.name))
				])
			: [[], [], [], [], [], []];

	const viewsByBroadcast = new Map(
		viewStats.map((row) => [
			row.broadcastId,
			{ views: Number(row.views ?? 0), uniqueViewers: Number(row.uniqueViewers ?? 0) }
		])
	);
	const viewersByBroadcast = new Map<string, Array<{ id: string; name: string }>>();
	for (const row of viewerRows) {
		const list = viewersByBroadcast.get(row.broadcastId) ?? [];
		list.push({ id: row.id, name: row.name });
		viewersByBroadcast.set(row.broadcastId, list);
	}
	const messagesByBroadcast = new Map(
		messageStats.map((row) => [row.broadcastId, Number(row.value ?? 0)])
	);
	const reactionsByBroadcast = new Map(
		reactionStats.map((row) => [row.broadcastId, Number(row.value ?? 0)])
	);
	const illustrationsByChapter = new Map(
		illustrationStats.map((row) => [row.chapterId, Number(row.value ?? 0)])
	);
	const peopleByBroadcast = new Map<string, Array<{ id: string; name: string }>>();
	for (const row of activePeopleRows) {
		const list = peopleByBroadcast.get(row.broadcastId) ?? [];
		list.push({ id: row.id, name: row.name });
		peopleByBroadcast.set(row.broadcastId, list);
	}

	const broadcastRows = rows.map((row) => {
		const itemsView = getBroadcastItemsView(row.items, row.currentItemId);
		const current = itemsView.current;
		const firstItem = resolveBroadcastItem(row.items, null);
		const currentItemId = current?.id ?? row.currentItemId;
		const illustrationChapterIds = new Set(
			row.items.length > 0 ? row.items.map((item) => item.chapterId) : [row.legacyChapterId]
		);
		let illustrationCount = 0;
		for (const chapterId of illustrationChapterIds) {
			illustrationCount += illustrationsByChapter.get(chapterId) ?? 0;
		}
		const viewInfo = viewsByBroadcast.get(row.id);
		const people = peopleByBroadcast.get(row.id) ?? [];
		return {
			id: row.id,
			title: row.title,
			description: row.description,
			coverUrl: row.coverUrl,
			scheduledStartAt: row.scheduledStartAt,
			startedAt: row.startedAt,
			endedAt: row.endedAt,
			cancelledAt: row.cancelledAt,
			saveRecording: row.saveRecording,
			publishAfterEnd: row.publishAfterEnd,
			chatEnabled: row.chatEnabled,
			publishedAt: row.publishedAt,
			hostUserId: row.hostUserId,
			hostName: row.hostName,
			versionId: row.versionId,
			chapterId: firstItem?.chapterId ?? row.legacyChapterId,
			chapterTitle: current?.title ?? '',
			durationSeconds: itemsView.durationSeconds,
			volumeId: current?.volumeId ?? '',
			volumeTitle: current?.volumeTitle ?? '',
			bookId: current?.bookId ?? '',
			bookTitle: current?.bookTitle ?? '',
			items: row.items,
			currentItemId,
			itemCount: itemsView.count,
			itemsPreview: itemsView.preview,
			itemsHiddenCount: itemsView.hiddenCount,
			currentItem: current,
			kind: broadcastKind(
				broadcastListKindState(row, row.items, currentItemId, itemsView.durationSeconds),
				now
			),
			listeners: people.length,
			views: viewInfo?.views ?? 0,
			uniqueViewers: viewInfo?.uniqueViewers ?? 0,
			messageCount: messagesByBroadcast.get(row.id) ?? 0,
			reactionCount: reactionsByBroadcast.get(row.id) ?? 0,
			illustrationCount,
			people,
			viewers: viewersByBroadcast.get(row.id) ?? []
		};
	});

	// Admin picker: drafts stay listed and unpublished chapters are suffixed in the UI.
	const library = await loadAdminBroadcastLibrary({
		includeUnpublished: true,
		includePublishedFlag: true
	});
	const editId = url.searchParams.get('edit');
	const wantsEditor = url.searchParams.get('create') === '1' || Boolean(editId);
	const createData = wantsEditor
		? {
				...(await loadBroadcastCreationOptions()),
				library,
				editing: editId
					? await loadBroadcastEditingState(editId, locals.user?.id ?? '', library, true)
					: null,
				hasActive: false
			}
		: null;

	return {
		featureSettings,
		broadcasts: broadcastRows,
		stats: {
			total:
				Number(statusStats?.live ?? 0) +
				Number(statusStats?.scheduled ?? 0) +
				Number(statusStats?.ended ?? 0),
			live: Number(statusStats?.live ?? 0),
			scheduled: Number(statusStats?.scheduled ?? 0),
			ended: Number(statusStats?.ended ?? 0),
			views: Number(viewTotals?.views ?? 0),
			uniqueViewers: Number(viewTotals?.uniqueViewers ?? 0),
			messages: Number(messageTotals?.messages ?? 0)
		},
		library,
		createData,
		searchQuery,
		filter,
		pagination: {
			page: currentPage,
			pageSize: PAGE_SIZE,
			total,
			totalPages: pageCount(total, PAGE_SIZE)
		}
	};
};

export const actions = {
	updateBroadcast: communityBroadcastActions.updateBroadcast,
	...adminBroadcastCreateActions,

	// Explicit manual/batch lazy-state sync: the GET load no longer starts/ends
	// broadcasts or writes timeline segments. A cron can call syncDueBroadcasts() too.
	syncBroadcasts: async ({ locals }) => {
		requireAdmin(locals);
		const result = await syncDueBroadcasts();
		invalidateActiveBroadcastCache();
		return { success: true, message: `Статусы обновлены: ${result.synced}` };
	},
	saveAccess: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const current = await loadFeatureSettings(true);
		const saved = await saveFeatureSettings({
			...current,
			broadcastViewAll: form.get('broadcastViewAll') === 'true',
			broadcastCreateAll: form.get('broadcastCreateAll') === 'true',
			broadcastCoverUploads: form.get('broadcastCoverUploads') === 'true'
		});
		return {
			success: true,
			message: 'Доступ к трансляциям сохранён',
			featureSettings: saved
		};
	},
	saveBroadcast: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id', 36);
		const chapterId = text(form, 'chapterId', 128);
		const title = text(form, 'title', 255);
		const description = text(form, 'description', 4000);
		let coverUrl = text(form, 'coverUrl', 1024) || null;
		let coverBlurhash = text(form, 'coverBlurhash', 100) || null;
		let uploadedCoverKey: string | null = null;
		const coverFile = form.get('coverFile');
		if (coverFile instanceof File && coverFile.size > 0) {
			try {
				const uploaded = await uploadAndCatalogFile({
					buffer: Buffer.from(await coverFile.arrayBuffer()),
					type: 'image',
					originalName: coverFile.name,
					contentType: coverFile.type,
					folder: 'broadcasts',
					uploadedBy: locals.user?.id ?? null
				});
				coverUrl = uploaded.url;
				coverBlurhash = uploaded.blurhash ?? null;
				uploadedCoverKey = uploaded.deduplicated ? null : uploaded.key;
			} catch (error) {
				return fail(400, {
					error: error instanceof Error ? error.message : 'Не удалось загрузить обложку'
				});
			}
		}
		const rollbackUpload = async () => {
			if (uploadedCoverKey) {
				await deleteFromStorage(uploadedCoverKey).catch(() => {});
			}
		};
		const scheduledRaw = text(form, 'scheduledStartAt', 64);
		const scheduledIsoRaw = text(form, 'scheduledStartAtIso', 64);
		const scheduledStartAt = parseBroadcastStartDateTime(scheduledRaw, scheduledIsoRaw);
		if (!chapterId || !title) {
			await rollbackUpload();
			return fail(400, { error: 'Выберите главу и укажите название' });
		}
		if (!scheduledStartAt || Number.isNaN(scheduledStartAt.getTime())) {
			await rollbackUpload();
			return fail(400, { error: 'Укажите корректное время начала' });
		}
		let existingCoverUrl: string | null = null;
		let existingStartedAt: Date | null = null;
		let existingEndedAt: Date | null = null;
		let existingCancelledAt: Date | null = null;
		let existingChapterId = '';
		let existingSaveRecording = true;
		let existingPublishAfterEnd = true;
		let existingChatEnabled = true;
		let existingScheduledStartAt: Date | null = null;
		let existingVersionId = 'default';
		let existingCurrentItemId: string | null = null;
		let firstItem: { id: string; chapterId: string; versionId: string } | null = null;
		if (id) {
			const [existing] = await db
				.select({
					coverUrl: broadcasts.coverUrl,
					coverBlurhash: broadcasts.coverBlurhash,
					chapterId: broadcasts.chapterId,
					startedAt: broadcasts.startedAt,
					endedAt: broadcasts.endedAt,
					cancelledAt: broadcasts.cancelledAt,
					saveRecording: broadcasts.saveRecording,
					publishAfterEnd: broadcasts.publishAfterEnd,
					chatEnabled: broadcasts.chatEnabled,
					scheduledStartAt: broadcasts.scheduledStartAt,
					versionId: broadcasts.versionId,
					currentItemId: broadcasts.currentItemId
				})
				.from(broadcasts)
				.where(eq(broadcasts.id, id))
				.limit(1);
			if (!existing) {
				await rollbackUpload();
				return fail(404, { error: 'Трансляция не найдена' });
			}
			existingCoverUrl = existing.coverUrl ?? null;
			existingStartedAt = existing.startedAt ?? null;
			existingEndedAt = existing.endedAt ?? null;
			existingCancelledAt = existing.cancelledAt ?? null;
			existingChapterId = existing.chapterId;
			existingSaveRecording = existing.saveRecording;
			existingPublishAfterEnd = existing.publishAfterEnd;
			existingChatEnabled = existing.chatEnabled;
			existingScheduledStartAt = existing.scheduledStartAt ?? null;
			existingVersionId = existing.versionId ?? 'default';
			existingCurrentItemId = existing.currentItemId ?? null;
			if (!coverBlurhash) coverBlurhash = existing.coverBlurhash ?? null;
			const [item] = await db
				.select({
					id: broadcastItems.id,
					chapterId: broadcastItems.chapterId,
					versionId: broadcastItems.versionId
				})
				.from(broadcastItems)
				.where(eq(broadcastItems.broadcastId, id))
				.orderBy(
					asc(broadcastItems.position),
					asc(broadcastItems.createdAt),
					asc(broadcastItems.id)
				)
				.limit(1);
			firstItem = item ?? null;
		}
		const existingLifecycle = broadcastLifecycle({
			hostUserId: null,
			startedAt: existingStartedAt,
			endedAt: existingEndedAt,
			cancelledAt: existingCancelledAt
		});
		const scheduleChanged = Boolean(
			existingScheduledStartAt && existingScheduledStartAt.getTime() !== scheduledStartAt.getTime()
		);
		if (existingLifecycle === 'ended') {
			const settingsChanged =
				bool(form, 'saveRecording', true) !== existingSaveRecording ||
				bool(form, 'publishAfterEnd', true) !== existingPublishAfterEnd ||
				bool(form, 'chatEnabled', true) !== existingChatEnabled;
			if (
				chapterId !== (firstItem?.chapterId ?? existingChapterId) ||
				scheduleChanged ||
				settingsChanged
			) {
				await rollbackUpload();
				return fail(400, {
					error: 'У завершённой трансляции можно изменить только название, описание и обложку'
				});
			}
		}
		if (existingLifecycle === 'live' && scheduleChanged) {
			await rollbackUpload();
			return fail(400, { error: 'У начавшейся трансляции нельзя изменить дату и время' });
		}
		if (existingLifecycle === 'live' && chapterId !== (firstItem?.chapterId ?? existingChapterId)) {
			await rollbackUpload();
			return fail(400, { error: 'Главу, которая уже участвовала в эфире, изменить нельзя' });
		}
		const itemVersionId = firstItem?.versionId || existingVersionId || 'default';
		const itemSnapshot = await loadBroadcastItemSnapshot(chapterId, itemVersionId);
		if (!itemSnapshot) {
			await rollbackUpload();
			return fail(404, { error: 'Глава не найдена' });
		}
		const scheduleError = validateBroadcastScheduledStart(scheduledStartAt, {
			allowPast: Boolean(existingStartedAt)
		});
		if (scheduleError) {
			await rollbackUpload();
			return fail(400, { error: scheduleError });
		}

		try {
			if (id) {
				await db.transaction(async (tx) => {
					await tx
						.update(broadcasts)
						.set({
							chapterId,
							versionId: itemVersionId,
							title,
							description,
							coverUrl,
							coverBlurhash,
							scheduledStartAt,
							saveRecording: bool(form, 'saveRecording', true),
							publishAfterEnd: bool(form, 'publishAfterEnd', true),
							chatEnabled: bool(form, 'chatEnabled', true),
							cancelledAt: null,
							updatedAt: new Date()
						})
						.where(eq(broadcasts.id, id));
					if (firstItem) {
						if (firstItem.chapterId !== chapterId) {
							await tx
								.update(broadcastItems)
								.set(itemSnapshot)
								.where(eq(broadcastItems.id, firstItem.id));
						}
						if (!existingCurrentItemId) {
							await tx
								.update(broadcasts)
								.set({ currentItemId: firstItem.id })
								.where(eq(broadcasts.id, id));
						}
					} else {
						const [createdItem] = await tx
							.insert(broadcastItems)
							.values({
								broadcastId: id,
								position: 0,
								versionId: itemVersionId,
								...itemSnapshot
							})
							.returning({ id: broadcastItems.id });
						if (createdItem) {
							await tx
								.update(broadcasts)
								.set({ currentItemId: createdItem.id })
								.where(eq(broadcasts.id, id));
						}
					}
				});
				if (existingCoverUrl && existingCoverUrl !== coverUrl) {
					await maybeDeleteUnusedBroadcastCover(existingCoverUrl, id);
				}
			} else {
				await db.transaction(async (tx) => {
					const [createdBroadcast] = await tx
						.insert(broadcasts)
						.values({
							chapterId,
							versionId: itemVersionId,
							title,
							description,
							coverUrl,
							coverBlurhash,
							scheduledStartAt,
							saveRecording: bool(form, 'saveRecording', true),
							publishAfterEnd: bool(form, 'publishAfterEnd', true),
							chatEnabled: bool(form, 'chatEnabled', true),
							createdBy: locals.user?.id ?? null
						})
						.returning({ id: broadcasts.id });
					if (!createdBroadcast) throw new Error('Не удалось создать трансляцию');
					const [createdItem] = await tx
						.insert(broadcastItems)
						.values({
							broadcastId: createdBroadcast.id,
							position: 0,
							versionId: itemVersionId,
							...itemSnapshot
						})
						.returning({ id: broadcastItems.id });
					if (createdItem) {
						await tx
							.update(broadcasts)
							.set({ currentItemId: createdItem.id })
							.where(eq(broadcasts.id, createdBroadcast.id));
					}
				});
			}
		} catch (err) {
			await rollbackUpload();
			throw err;
		}
		invalidateActiveBroadcastCache(id || undefined);
		if (
			id &&
			!existingStartedAt &&
			existingScheduledStartAt &&
			existingScheduledStartAt.getTime() !== scheduledStartAt.getTime()
		) {
			try {
				await notifyBroadcastRescheduled({
					broadcastId: id,
					title,
					hostUserId: null,
					description,
					coverUrl,
					previousStartAt: existingScheduledStartAt,
					scheduledStartAt
				});
			} catch {
				// The save must succeed even if the auxiliary notification fails.
			}
		}
		return { success: true, message: 'Трансляция сохранена' };
	},
	cancelBroadcast: async ({ request, locals }) => {
		requireAdmin(locals);
		const id = text(await request.formData(), 'id', 36);
		const state = await loadBroadcastState(id);
		if (!state) return fail(404, { error: 'Трансляция не найдена' });
		if (state.startedAt || state.endedAt) {
			return fail(400, { error: 'Отменить можно только ещё не начавшуюся трансляцию' });
		}
		if (!state.cancelledAt) {
			await db
				.update(broadcasts)
				.set({ cancelledAt: new Date(), updatedAt: new Date() })
				.where(eq(broadcasts.id, id));
		}
		return { success: true, message: 'Трансляция отменена' };
	},

	startBroadcast: async ({ request, locals }) => {
		requireAdmin(locals);
		const id = text(await request.formData(), 'id', 36);
		await markBroadcastStarted(id);
		return { success: true, message: 'Трансляция начата' };
	},
	endBroadcast: async ({ request, locals }) => {
		requireAdmin(locals);
		const id = text(await request.formData(), 'id', 36);
		await markBroadcastEnded(id);
		return { success: true, message: 'Трансляция завершена' };
	},
	publishBroadcast: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id', 36);
		const state = await syncBroadcast(id);
		if (!state?.endedAt) return fail(400, { error: 'Сначала завершите трансляцию' });
		if (!state.saveRecording) return fail(400, { error: 'Запись отключена при создании' });
		await publishBroadcast(id);
		return { success: true, message: 'Трансляция опубликована' };
	},
	deleteBroadcast: async ({ request, locals }) => {
		requireAdmin(locals);
		const id = text(await request.formData(), 'id', 36);
		const [existing] = await db
			.select({
				id: broadcasts.id,
				title: broadcasts.title,
				description: broadcasts.description,
				hostUserId: broadcasts.hostUserId,
				coverUrl: broadcasts.coverUrl,
				startedAt: broadcasts.startedAt,
				endedAt: broadcasts.endedAt
			})
			.from(broadcasts)
			.where(eq(broadcasts.id, id))
			.limit(1);
		await db.delete(broadcasts).where(eq(broadcasts.id, id));
		if (existing?.coverUrl) {
			await maybeDeleteUnusedBroadcastCover(existing.coverUrl);
		}
		invalidateActiveBroadcastCache(id);
		if (existing && !existing.endedAt) {
			try {
				await notifyBroadcastCancelled({
					broadcastId: existing.id,
					title: existing.title,
					hostUserId: existing.hostUserId,
					description: existing.description,
					coverUrl: existing.coverUrl
				});
			} catch {
				// Best effort: the broadcast is already deleted.
			}
		}
		return { success: true, message: 'Трансляция удалена' };
	}
} satisfies Actions;

export type AdminBroadcastsPageData = Awaited<ReturnType<typeof load>>;
export type AdminBroadcastsActionData =
	import('@sveltejs/kit').AwaitedActions<typeof actions> | null;
