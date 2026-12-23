import { fail } from '@sveltejs/kit';
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	books,
	chapterMoments,
	broadcastItems,
	broadcastListeners,
	broadcastMessages,
	broadcastReactions,
	broadcastViews,
	broadcasts,
	chapters,
	chapterAudioVersions,
	volumes
} from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { requireAdmin } from '$lib/server/admin';
import { loadFeatureSettings, saveFeatureSettings } from '$lib/server/site-settings';
import { deleteFromStorage } from '$lib/server/storage/r2';
import { uploadAndCatalogFile } from '$lib/server/storage/media-catalog';
import { maybeDeleteUnusedBroadcastCover } from '$lib/server/storage/r2-orphans';
import { validateBroadcastScheduledStart } from '$lib/broadcasts/domain';
import { parseBroadcastStartDateTime } from '$lib/utils/time';
import { notifyBroadcastCancelled, notifyBroadcastRescheduled } from '$lib/server/notifications';
import {
	getBroadcastItemsView,
	normalizeBroadcastSearch,
	broadcastSearchPattern,
	resolveBroadcastItem
} from '$lib/broadcasts/list';
import {
	applyBroadcastSyncState,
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
import type { Actions, PageServerLoad } from './$types';

function text(form: FormData, key: string, max = 2000): string {
	return String(form.get(key) ?? '')
		.trim()
		.slice(0, max);
}

function bool(form: FormData, key: string, fallback = false): boolean {
	const value = form.get(key);
	return value == null ? fallback : String(value) === 'true' || String(value) === 'on';
}

interface BroadcastItemSnapshotValues {
	chapterId: string;
	title: string;
	chapterNumber: number;
	volumeId: string;
	volumeTitle: string;
	bookId: string;
	bookTitle: string;
	audioUrl: string;
	durationSeconds: number;
}

/** Loads the chapter snapshot stored in broadcast_items for the admin single-chapter editor. */
async function loadBroadcastItemSnapshot(
	chapterId: string,
	versionId: string
): Promise<BroadcastItemSnapshotValues | null> {
	const [row] = await db
		.select({
			chapterId: chapters.id,
			title: chapters.title,
			chapterNumber: chapters.chapterNumber,
			volumeId: volumes.id,
			volumeTitle: volumes.title,
			bookId: books.id,
			bookTitle: books.title,
			chapterAudioUrl: chapters.audioUrl,
			chapterDurationSeconds: chapters.durationSeconds,
			versionAudioUrl: chapterAudioVersions.audioUrl,
			versionDurationSeconds: chapterAudioVersions.durationSeconds
		})
		.from(chapters)
		.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
		.innerJoin(books, eq(books.id, volumes.bookId))
		.leftJoin(
			chapterAudioVersions,
			and(
				eq(chapterAudioVersions.chapterId, chapters.id),
				eq(chapterAudioVersions.versionId, versionId)
			)
		)
		.where(eq(chapters.id, chapterId))
		.limit(1);
	if (!row) return null;
	return {
		chapterId: row.chapterId,
		title: row.title,
		chapterNumber: row.chapterNumber,
		volumeId: row.volumeId,
		volumeTitle: row.volumeTitle,
		bookId: row.bookId,
		bookTitle: row.bookTitle,
		audioUrl: row.versionAudioUrl ?? row.chapterAudioUrl,
		durationSeconds: row.versionDurationSeconds ?? row.chapterDurationSeconds
	};
}

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals);
	const searchQuery = normalizeBroadcastSearch(url.searchParams.get('q'));
	const pattern = broadcastSearchPattern(searchQuery);
	const rows = await db
		.select({
			id: broadcasts.id,
			title: broadcasts.title,
			description: broadcasts.description,
			coverUrl: broadcasts.coverUrl,
			scheduledStartAt: broadcasts.scheduledStartAt,
			startedAt: broadcasts.startedAt,
			endedAt: broadcasts.endedAt,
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
		.where(pattern ? broadcastSearchCondition(pattern) : undefined)
		.orderBy(desc(broadcasts.scheduledStartAt));

	const featureSettings = await loadFeatureSettings(true);
	const synced = await Promise.all(
		rows.map(async (row) => applyBroadcastSyncState(row, await syncBroadcast(row.id)))
	);
	const now = new Date();
	const since = new Date(now.getTime() - ACTIVE_LISTENER_WINDOW_MS);
	const broadcastIds = synced.map((row) => row.id);
	const chapterIds = [
		...new Set(
			synced.flatMap((row) =>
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

	const broadcastRows = synced.map((row) => {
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

	// The admin picker shares the community picker's book → volume → chapter
	// cascade. Unlike the community page it also lists unpublished chapters
	// (suffixed in the UI) and has no audio versions to choose from.
	const [bookRows, volumeRows, chapterRows] = await Promise.all([
		db
			.select({ id: books.id, title: books.title, coverUrl: books.coverUrl })
			.from(books)
			.orderBy(asc(books.sortOrder), asc(books.title)),
		db
			.select({
				id: volumes.id,
				bookId: volumes.bookId,
				title: volumes.title,
				volumeNumber: volumes.volumeNumber,
				coverUrl: volumes.coverUrl,
				displayLabel: volumes.displayLabel,
				badgeLabel: volumes.badgeLabel
			})
			.from(volumes)
			.orderBy(asc(volumes.sortOrder), asc(volumes.volumeNumber), asc(volumes.title)),
		db
			.select({
				id: chapters.id,
				volumeId: chapters.volumeId,
				title: chapters.title,
				chapterNumber: chapters.chapterNumber,
				durationSeconds: chapters.durationSeconds,
				published: chapters.published
			})
			.from(chapters)
			.orderBy(asc(chapters.chapterNumber), asc(chapters.title))
	]);
	const library = bookRows.map((book) => ({
		...book,
		volumes: volumeRows
			.filter((volume) => volume.bookId === book.id)
			.map((volume) => ({
				...volume,
				chapters: chapterRows
					.filter((chapter) => chapter.volumeId === volume.id)
					.map((chapter) => ({ ...chapter, versions: [] }))
			}))
	}));

	return {
		featureSettings,
		broadcasts: broadcastRows,
		library,
		searchQuery
	};
};

export const actions: Actions = {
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
		let existingScheduledStartAt: Date | null = null;
		let existingVersionId = 'default';
		let existingCurrentItemId: string | null = null;
		let firstItem: { id: string; chapterId: string; versionId: string } | null = null;
		if (id) {
			const [existing] = await db
				.select({
					coverUrl: broadcasts.coverUrl,
					coverBlurhash: broadcasts.coverBlurhash,
					startedAt: broadcasts.startedAt,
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
};
