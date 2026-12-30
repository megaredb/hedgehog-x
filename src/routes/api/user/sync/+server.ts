import { createHash } from 'node:crypto';
import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import {
	chapterLikes,
	volumeLikes,
	listeningProgress,
	listeningHistory,
	bookmarks,
	broadcastItems,
	broadcastTimelineSegments,
	chapters,
	volumes,
	books,
	broadcasts,
	userPreferences,
	broadcastProgress
} from '$lib/server/db';
import { createLogger } from '$lib/shared/lib/logger';
import { normalizeVersionId } from '$lib/entities/audio';
import { resolveBookmarkId } from '$lib/server/bookmark-id';
import { normalizePreferencesPatch, PREFERENCE_FIELD_KEYS } from '$lib/shared/settings';
import { boundedText as text, timestampSeconds as time } from '$lib/shared/lib/utils';
import { createRateLimiter } from '$lib/server/rate-limit';
import { hasLinkedTelegramAccount } from '$lib/server/telegram-notifications';
import { isAdminRole } from '$lib/server/admin';
import type { RequestHandler } from './$types';

const log = createLogger('UserSyncAPI');
const MAX_ITEMS = 100;
const MAX_BODY_BYTES = 1024 * 1024;
/** bookmarks.id is varchar(36); longer client ids would make PostgreSQL throw. */
const MAX_BOOKMARK_ID_LENGTH = 36;
const syncRateLimiter = createRateLimiter(120, 60_000);

function allowRequest(key: string): boolean {
	return syncRateLimiter.allow(key);
}

export const GET: RequestHandler = async ({ locals, request }) => {
	const user = locals.user;
	if (!user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const sessionCreatedAt = locals.session?.createdAt
		? new Date(locals.session.createdAt).getTime()
		: 0;
	const userCreatedAt = user.createdAt ? new Date(user.createdAt).getTime() : 0;
	const isNewUser =
		sessionCreatedAt > 0 &&
		userCreatedAt > 0 &&
		Math.abs(sessionCreatedAt - userCreatedAt) < 60_000;

	const [
		userChapterLikes,
		userVolumeLikes,
		userProgress,
		userBookmarks,
		userHistory,
		userPrefsRows,
		userBroadcastProgress
	] = await Promise.all([
		db.select().from(chapterLikes).where(eq(chapterLikes.userId, user.id)).limit(5000),
		db.select().from(volumeLikes).where(eq(volumeLikes.userId, user.id)).limit(2000),
		db.select().from(listeningProgress).where(eq(listeningProgress.userId, user.id)).limit(5000),
		db.select().from(bookmarks).where(eq(bookmarks.userId, user.id)).limit(2000),
		db
			.select()
			.from(listeningHistory)
			.where(eq(listeningHistory.userId, user.id))
			.orderBy(desc(listeningHistory.endedAt))
			.limit(500),
		db.select().from(userPreferences).where(eq(userPreferences.userId, user.id)).limit(1),
		db
			.select({
				broadcastId: broadcastProgress.broadcastId,
				kind: broadcastProgress.kind,
				positionSeconds: broadcastProgress.positionSeconds,
				isCompleted: broadcastProgress.isCompleted,
				updatedAt: broadcastProgress.updatedAt,
				chapterId: broadcasts.chapterId,
				versionId: broadcasts.versionId,
				title: broadcasts.title,
				coverUrl: broadcasts.coverUrl,
				volumeCoverUrl: volumes.coverUrl,
				volumeTitle: volumes.title,
				bookTitle: books.title,
				durationSeconds: chapters.durationSeconds
			})
			.from(broadcastProgress)
			.leftJoin(broadcasts, eq(broadcastProgress.broadcastId, broadcasts.id))
			.leftJoin(chapters, eq(broadcasts.chapterId, chapters.id))
			.leftJoin(volumes, eq(chapters.volumeId, volumes.id))
			.leftJoin(books, eq(volumes.bookId, books.id))
			.where(eq(broadcastProgress.userId, user.id))
			.orderBy(desc(broadcastProgress.updatedAt))
			.limit(500)
	]);
	const pref = userPrefsRows[0] ?? null;

	// A replay position is program time; the legacy join on chapters.durationSeconds only
	// returned the current chapter duration and made hydrated history/progress wrong for
	// multi-chapter broadcasts. Prefer the sum of the playlist items instead.
	const broadcastProgramDurations = new Map<string, number>();
	const broadcastReplayDurations = new Map<string, number>();
	const progressBroadcastIds = [...new Set(userBroadcastProgress.map((bp) => bp.broadcastId))];
	if (progressBroadcastIds.length > 0) {
		const durationRows = await db
			.select({
				broadcastId: broadcastItems.broadcastId,
				durationSeconds: sql<number>`coalesce(sum(${broadcastItems.durationSeconds}), 0)`
			})
			.from(broadcastItems)
			.where(inArray(broadcastItems.broadcastId, progressBroadcastIds))
			.groupBy(broadcastItems.broadcastId);
		for (const row of durationRows) {
			broadcastProgramDurations.set(row.broadcastId, Number(row.durationSeconds) || 0);
		}
		const segmentDurationRows = await db
			.select({
				broadcastId: broadcastTimelineSegments.broadcastId,
				durationSeconds: sql<number>`coalesce(max(${broadcastTimelineSegments.programEndSeconds}), 0)`
			})
			.from(broadcastTimelineSegments)
			.where(inArray(broadcastTimelineSegments.broadcastId, progressBroadcastIds))
			.groupBy(broadcastTimelineSegments.broadcastId);
		for (const row of segmentDurationRows) {
			const seconds = Number(row.durationSeconds) || 0;
			if (seconds > 0) broadcastReplayDurations.set(row.broadcastId, seconds);
		}
	}

	const payload = {
		authenticated: true,
		userId: user.id,
		userName: user.name,
		isNewUser,
		chapterLikes: userChapterLikes.map((like) => ({
			chapterId: like.chapterId,
			versionId: like.versionId,
			createdAt: like.createdAt?.getTime() || 0
		})),
		volumeLikes: userVolumeLikes.map((like) => ({
			volumeId: like.volumeId,
			createdAt: like.createdAt?.getTime() || 0
		})),
		listeningProgress: userProgress.map((progress) => ({
			chapterId: progress.chapterId,
			versionId: progress.versionId,
			progressSeconds: progress.progressSeconds,
			isCompleted: progress.isCompleted || false,
			updatedAt: progress.updatedAt?.getTime() || 0
		})),
		listeningHistory: userHistory.map((entry) => ({
			id: entry.id,
			chapterId: entry.chapterId,
			versionId: entry.versionId,
			startedAt: entry.startedAt.getTime(),
			endedAt: entry.endedAt.getTime(),
			startPositionSeconds: entry.startPositionSeconds,
			endPositionSeconds: entry.endPositionSeconds,
			listenedSeconds: entry.listenedSeconds,
			isCompleted: entry.isCompleted
		})),
		bookmarks: userBookmarks.map((bookmark) => ({
			id: bookmark.id,
			chapterId: bookmark.chapterId,
			broadcastId: bookmark.broadcastId ?? null,
			broadcastItemId: bookmark.broadcastItemId ?? null,
			versionId: bookmark.versionId,
			timestampSeconds: bookmark.timestampSeconds,
			endTimestampSeconds: bookmark.endTimestampSeconds ?? null,
			note: bookmark.note || '',
			createdAt: bookmark.createdAt?.getTime() || 0
		})),
		broadcastProgress: userBroadcastProgress.map((bp) => ({
			broadcastId: bp.broadcastId,
			kind: bp.kind,
			positionSeconds: bp.positionSeconds,
			isCompleted: bp.isCompleted,
			updatedAt: bp.updatedAt?.getTime() || 0,
			chapterId: bp.chapterId ?? null,
			versionId: bp.versionId ?? 'default',
			title: bp.title ?? null,
			coverUrl: bp.coverUrl ?? bp.volumeCoverUrl ?? null,
			bookTitle: bp.bookTitle ?? null,
			volumeTitle: bp.volumeTitle ?? null,
			durationSeconds:
				bp.kind === 'replay'
					? (broadcastReplayDurations.get(bp.broadcastId) ??
						broadcastProgramDurations.get(bp.broadcastId) ??
						bp.durationSeconds ??
						0)
					: (broadcastProgramDurations.get(bp.broadcastId) ?? bp.durationSeconds ?? 0)
		})),
		preferences: pref
			? {
					theme: pref.theme,
					sidebarCollapsed: pref.sidebarCollapsed,
					seekStep: pref.seekStep,
					playbackRate: pref.playbackRate,
					autoAdvance: pref.autoAdvance,
					wakeLock: pref.wakeLock,
					reduceMotion: pref.reduceMotion,
					snowfall: pref.snowfall,
					volume: pref.volume,
					lastPlayerState: pref.lastPlayerState ?? null,
					chapterNotifications: pref.chapterNotifications,
					paymentNotifications: pref.paymentNotifications,
					subscriptionExpiryNotifications: pref.subscriptionExpiryNotifications,
					systemNotifications: pref.systemNotifications,
					leaderboardNotifications: pref.leaderboardNotifications,
					proposalNotifications: pref.proposalNotifications,
					broadcastOfficialNotifications: pref.broadcastOfficialNotifications,
					broadcastCommunityNotifications: pref.broadcastCommunityNotifications,
					telegramNotifications: pref.telegramNotifications,
					telegramQuiet: pref.telegramQuiet,
					updatedAt: pref.updatedAt?.getTime() || 0
				}
			: null
	};

	const etag = `W/"${createHash('sha1').update(JSON.stringify(payload)).digest('hex')}"`;
	const ifNoneMatch = request.headers.get('if-none-match');
	if (ifNoneMatch && ifNoneMatch.split(',').some((tag) => tag.trim() === etag)) {
		return new Response(null, {
			status: 304,
			headers: {
				ETag: etag,
				'Cache-Control': 'private, no-store'
			}
		});
	}

	return json(payload, {
		headers: {
			ETag: etag,
			'Cache-Control': 'private, no-store'
		}
	});
};

export const POST: RequestHandler = async ({ request, locals }) => {
	const user = locals.user;
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const length = Number(request.headers.get('content-length') || '0');
	if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
		return json({ error: 'Sync body is too large', maxBytes: MAX_BODY_BYTES }, { status: 413 });
	}
	if (!allowRequest('user:' + user.id)) {
		return json(
			{ error: 'Too many sync requests' },
			{ status: 429, headers: { 'Retry-After': '60' } }
		);
	}

	let body: Record<string, unknown>;
	try {
		const rawBody = await request.text();
		if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
			return json({ error: 'Sync body is too large', maxBytes: MAX_BODY_BYTES }, { status: 413 });
		}
		const parsed = JSON.parse(rawBody);
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			return json({ error: 'Body must be a JSON object' }, { status: 400 });
		}
		body = parsed as Record<string, unknown>;
	} catch {
		return json({ error: 'Invalid JSON request body' }, { status: 400 });
	}

	const source = {
		progressUpdates: body.progressUpdates,
		bookmarkUpdates: body.bookmarkUpdates,
		volumeLikeUpdates: body.volumeLikeUpdates,
		chapterLikeUpdates: body.chapterLikeUpdates,
		historyUpdates: body.historyUpdates
	};
	for (const value of Object.values(source)) {
		if (value !== undefined && !Array.isArray(value))
			return json({ error: 'Each update field must be an array' }, { status: 400 });
		if (Array.isArray(value) && value.length > MAX_ITEMS)
			return json({ error: 'Too many items in one batch', max: MAX_ITEMS }, { status: 413 });
	}

	const rawPrefs = body.preferencesUpdate;
	if (
		rawPrefs !== undefined &&
		rawPrefs !== null &&
		(typeof rawPrefs !== 'object' || Array.isArray(rawPrefs))
	) {
		return json({ error: 'preferencesUpdate must be a JSON object' }, { status: 400 });
	}
	const preferencesUpdate = normalizePreferencesPatch(rawPrefs);
	if (
		preferencesUpdate &&
		(preferencesUpdate.telegramNotifications === true ||
			preferencesUpdate.telegramQuiet === true) &&
		!(await hasLinkedTelegramAccount(user.id))
	) {
		// Same rule as the legacy notification settings endpoint: Telegram delivery
		// switches cannot be enabled for an account without a linked Telegram.
		delete preferencesUpdate.telegramNotifications;
		delete preferencesUpdate.telegramQuiet;
		if (preferencesUpdate.fieldTimestamps) {
			delete preferencesUpdate.fieldTimestamps.telegramNotifications;
			delete preferencesUpdate.fieldTimestamps.telegramQuiet;
		}
	}

	const errors: string[] = [];
	const progress: Array<{
		chapterId: string;
		versionId: string;
		progressSeconds: number;
		isCompleted: boolean;
		updatedAt: number;
	}> = [];
	for (const raw of Array.isArray(source.progressUpdates) ? source.progressUpdates : []) {
		const item = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
		const chapterId = text(item?.chapterId);
		const progressSeconds = typeof item?.progressSeconds === 'number' ? item.progressSeconds : NaN;
		if (
			!chapterId ||
			!Number.isFinite(progressSeconds) ||
			progressSeconds < 0 ||
			progressSeconds > 86_400
		) {
			if (errors.length < 5) errors.push('Invalid progress update');
			continue;
		}
		const rawUpdatedAt = typeof item?.updatedAt === 'number' ? item.updatedAt : 0;
		const updatedAt =
			Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0
				? Math.min(rawUpdatedAt, Date.now() + 5 * 60_000)
				: Date.now();
		progress.push({
			chapterId,
			versionId: normalizeVersionId(item?.versionId),
			progressSeconds: Math.floor(progressSeconds),
			isCompleted: item?.isCompleted === true,
			updatedAt
		});
	}

	const bookmarkUpdates: Array<{
		id: string;
		chapterId: string;
		broadcastId: string | null;
		/** undefined means an old client that did not send the field: preserve existing binding. */
		broadcastItemId?: string | null;
		versionId: string;
		timestampSeconds: number;
		endTimestampSeconds: number | null;
		note: string;
		action: 'upsert' | 'delete';
	}> = [];
	for (const raw of Array.isArray(source.bookmarkUpdates) ? source.bookmarkUpdates : []) {
		const item = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
		if (typeof item?.id === 'string' && item.id.trim().length > MAX_BOOKMARK_ID_LENGTH) {
			return json(
				{ error: 'Bookmark id is too long', maxLength: MAX_BOOKMARK_ID_LENGTH },
				{ status: 400 }
			);
		}
		const id = text(item?.id, MAX_BOOKMARK_ID_LENGTH);
		const chapterId = text(item?.chapterId);
		const timestampSeconds = time(item?.timestampSeconds);
		const endTimestampSeconds =
			item?.endTimestampSeconds === null || item?.endTimestampSeconds === undefined
				? null
				: time(item.endTimestampSeconds);
		const note = typeof item?.note === 'string' ? item.note.slice(0, 500) : '';
		const broadcastId =
			typeof item?.broadcastId === 'string' ? text(item.broadcastId, 128) || null : null;
		const broadcastItemId =
			item?.broadcastItemId === undefined ? undefined : text(item.broadcastItemId, 36) || null;
		const action = item?.action === 'delete' ? 'delete' : 'upsert';
		if (!id || (action === 'upsert' && (!chapterId || timestampSeconds === null))) {
			if (errors.length < 5) errors.push('Invalid bookmark update');
			continue;
		}
		if (
			action === 'upsert' &&
			endTimestampSeconds !== null &&
			endTimestampSeconds <= (timestampSeconds ?? 0)
		) {
			if (errors.length < 5) errors.push('Bookmark end must be after start');
			continue;
		}
		bookmarkUpdates.push({
			id,
			chapterId: chapterId ?? '',
			broadcastId,
			broadcastItemId,
			versionId: normalizeVersionId(item?.versionId),
			timestampSeconds: timestampSeconds ?? 0,
			endTimestampSeconds: action === 'upsert' ? endTimestampSeconds : null,
			note,
			action
		});
	}

	const volumeLikeUpdates: Array<{ volumeId: string; action: 'like' | 'unlike' }> = [];
	for (const raw of Array.isArray(source.volumeLikeUpdates) ? source.volumeLikeUpdates : []) {
		const item = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
		const volumeId = text(item?.volumeId) || text(item?.id);
		const action = item?.action === 'unlike' ? 'unlike' : 'like';
		if (!volumeId) {
			if (errors.length < 5) errors.push('Invalid volume like update');
			continue;
		}
		volumeLikeUpdates.push({ volumeId, action });
	}

	const chapterLikeUpdates: Array<{
		chapterId: string;
		versionId: string;
		action: 'like' | 'unlike';
	}> = [];
	for (const raw of Array.isArray(source.chapterLikeUpdates) ? source.chapterLikeUpdates : []) {
		const item = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
		const chapterId = text(item?.chapterId) || text(item?.id);
		const action = item?.action === 'unlike' ? 'unlike' : 'like';
		if (!chapterId) {
			if (errors.length < 5) errors.push('Invalid chapter like update');
			continue;
		}
		chapterLikeUpdates.push({
			chapterId,
			versionId: normalizeVersionId(item?.versionId),
			action
		});
	}

	const historyUpdates: Array<{
		id: string;
		chapterId: string;
		versionId: string;
		startedAt: Date;
		endedAt: Date;
		startPositionSeconds: number;
		endPositionSeconds: number;
		listenedSeconds: number;
		isCompleted: boolean;
	}> = [];
	for (const raw of Array.isArray(source.historyUpdates) ? source.historyUpdates : []) {
		const item = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
		const id = text(item?.id, 36);
		const chapterId = text(item?.chapterId);
		const startedMs = typeof item?.startedAt === 'number' ? item.startedAt : NaN;
		const endedMs = typeof item?.endedAt === 'number' ? item.endedAt : NaN;
		const startPos = time(item?.startPositionSeconds) ?? 0;
		const endPos = time(item?.endPositionSeconds) ?? 0;
		const listened =
			typeof item?.listenedSeconds === 'number' &&
			Number.isFinite(item.listenedSeconds) &&
			item.listenedSeconds >= 0 &&
			item.listenedSeconds <= 86_400
				? Math.floor(item.listenedSeconds)
				: 0;
		if (
			!id ||
			!chapterId ||
			!Number.isFinite(startedMs) ||
			!Number.isFinite(endedMs) ||
			startedMs <= 0 ||
			endedMs < startedMs
		) {
			if (errors.length < 5) errors.push('Invalid history update');
			continue;
		}
		historyUpdates.push({
			id,
			chapterId,
			versionId: normalizeVersionId(item?.versionId),
			startedAt: new Date(startedMs),
			endedAt: new Date(endedMs),
			startPositionSeconds: startPos,
			endPositionSeconds: endPos,
			listenedSeconds: listened,
			isCompleted: item?.isCompleted === true
		});
	}

	try {
		const result = await db.transaction(async (tx) => {
			const chapterIds = [
				...new Set([
					...progress.map((item) => item.chapterId),
					...bookmarkUpdates
						.filter((item) => item.action === 'upsert')
						.map((item) => item.chapterId),
					...chapterLikeUpdates.map((item) => item.chapterId),
					...historyUpdates.map((item) => item.chapterId)
				])
			];
			const volumeIds = [...new Set(volumeLikeUpdates.map((item) => item.volumeId))];
			// Regular users may only leave progress/likes/history for content that is
			// actually published (chapter and its volume). Admins/authors keep access to
			// drafts for previews; bookmark deletes stay allowed for legacy cleanup.
			const adminViewer = isAdminRole(user.role);
			const knownChapters = chapterIds.length
				? await tx
						.select({ id: chapters.id })
						.from(chapters)
						.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
						.where(
							and(
								inArray(chapters.id, chapterIds),
								...(adminViewer ? [] : [eq(chapters.published, true), eq(volumes.published, true)])
							)
						)
				: [];
			const knownVolumes = volumeIds.length
				? await tx
						.select({ id: volumes.id })
						.from(volumes)
						.where(
							and(
								inArray(volumes.id, volumeIds),
								...(adminViewer ? [] : [eq(volumes.published, true)])
							)
						)
				: [];
			const bookmarkItemIds = [
				...new Set(
					bookmarkUpdates
						.filter((item) => item.action === 'upsert' && item.broadcastItemId)
						.map((item) => item.broadcastItemId as string)
				)
			];
			const knownBookmarkItems = bookmarkItemIds.length
				? await tx
						.select({
							id: broadcastItems.id,
							broadcastId: broadcastItems.broadcastId,
							chapterId: broadcastItems.chapterId,
							versionId: broadcastItems.versionId
						})
						.from(broadcastItems)
						.where(inArray(broadcastItems.id, bookmarkItemIds))
				: [];
			const knownBookmarkItemsById = new Map(knownBookmarkItems.map((item) => [item.id, item]));
			const knownChapterIds = new Set(knownChapters.map((item) => item.id));
			const knownVolumeIds = new Set(knownVolumes.map((item) => item.id));
			const skipped =
				progress.filter((item) => !knownChapterIds.has(item.chapterId)).length +
				bookmarkUpdates.filter(
					(item) => item.action === 'upsert' && !knownChapterIds.has(item.chapterId)
				).length +
				chapterLikeUpdates.filter((item) => !knownChapterIds.has(item.chapterId)).length +
				volumeLikeUpdates.filter((item) => !knownVolumeIds.has(item.volumeId)).length +
				historyUpdates.filter((item) => !knownChapterIds.has(item.chapterId)).length;
			const validProgress = progress.filter((item) => knownChapterIds.has(item.chapterId));
			const validBookmarks = bookmarkUpdates
				.filter((item) => item.action === 'delete' || knownChapterIds.has(item.chapterId))
				.map((item) => {
					if (item.action !== 'upsert' || !item.broadcastItemId) return item;
					const bound = knownBookmarkItemsById.get(item.broadcastItemId);
					if (
						!bound ||
						bound.chapterId !== item.chapterId ||
						normalizeVersionId(bound.versionId) !== item.versionId ||
						(item.broadcastId && bound.broadcastId !== item.broadcastId)
					) {
						// Unknown/stale item binding: keep the bookmark as a legacy chapter bookmark.
						return { ...item, broadcastItemId: null };
					}
					return item;
				});
			const validChapterLikes = chapterLikeUpdates.filter((item) =>
				knownChapterIds.has(item.chapterId)
			);
			const validVolumeLikes = volumeLikeUpdates.filter((item) =>
				knownVolumeIds.has(item.volumeId)
			);
			const validHistory = historyUpdates.filter((item) => knownChapterIds.has(item.chapterId));

			for (const item of validProgress) {
				await tx
					.insert(listeningProgress)
					.values({
						userId: user.id,
						chapterId: item.chapterId,
						versionId: item.versionId,
						progressSeconds: item.progressSeconds,
						isCompleted: item.isCompleted,
						updatedAt: new Date(item.updatedAt)
					})
					.onConflictDoUpdate({
						target: [
							listeningProgress.userId,
							listeningProgress.chapterId,
							listeningProgress.versionId
						],
						set: {
							// Position is last-write-wins by the moment it was heard, so a rewind
							// on a newer device is not overridden by an older GREATEST value.
							progressSeconds: item.progressSeconds,
							isCompleted: sql`COALESCE(${listeningProgress.isCompleted}, false) OR ${item.isCompleted}`,
							updatedAt: new Date(item.updatedAt)
						},
						setWhere: sql`${listeningProgress.updatedAt} < ${new Date(item.updatedAt).toISOString()}::timestamptz`
					});
			}

			const bookmarkCandidateIds = [...new Set(validBookmarks.map((item) => item.id))];
			const existingBookmarks = bookmarkCandidateIds.length
				? await tx
						.select({ id: bookmarks.id, userId: bookmarks.userId })
						.from(bookmarks)
						.where(inArray(bookmarks.id, bookmarkCandidateIds))
				: [];
			const ownBookmarkIds = new Set(
				existingBookmarks.filter((item) => item.userId === user.id).map((item) => item.id)
			);
			const foreignBookmarkIds = new Set(
				existingBookmarks.filter((item) => item.userId !== user.id).map((item) => item.id)
			);
			const bookmarkIdMap: Record<string, string> = {};
			for (const item of validBookmarks) {
				const targetId = bookmarkIdMap[item.id] ?? item.id;
				if (item.action === 'delete') {
					await tx
						.delete(bookmarks)
						.where(and(eq(bookmarks.id, targetId), eq(bookmarks.userId, user.id)));
					ownBookmarkIds.delete(targetId);
				} else if (ownBookmarkIds.has(targetId)) {
					await tx
						.update(bookmarks)
						.set({
							broadcastId: item.broadcastId,
							...(item.broadcastItemId !== undefined
								? { broadcastItemId: item.broadcastItemId }
								: {}),
							versionId: item.versionId,
							timestampSeconds: item.timestampSeconds,
							endTimestampSeconds: item.endTimestampSeconds,
							note: item.note
						})
						.where(and(eq(bookmarks.id, targetId), eq(bookmarks.userId, user.id)));
				} else {
					// Preserve client-generated UUIDs so subsequent edits/deletes match;
					// only reassign if another user already owns the id.
					const bookmarkId = resolveBookmarkId(item.id, foreignBookmarkIds);
					if (bookmarkId !== item.id) {
						bookmarkIdMap[item.id] = bookmarkId;
					}
					await tx.insert(bookmarks).values({
						id: bookmarkId,
						userId: user.id,
						chapterId: item.chapterId,
						broadcastId: item.broadcastId,
						broadcastItemId: item.broadcastItemId ?? null,
						versionId: item.versionId,
						timestampSeconds: item.timestampSeconds,
						endTimestampSeconds: item.endTimestampSeconds,
						note: item.note,
						createdAt: new Date()
					});
					ownBookmarkIds.add(bookmarkId);
				}
			}

			for (const item of validVolumeLikes) {
				if (item.action === 'unlike')
					await tx
						.delete(volumeLikes)
						.where(and(eq(volumeLikes.userId, user.id), eq(volumeLikes.volumeId, item.volumeId)));
				else
					await tx
						.insert(volumeLikes)
						.values({ userId: user.id, volumeId: item.volumeId, createdAt: new Date() })
						.onConflictDoNothing();
			}
			for (const item of validChapterLikes) {
				if (item.action === 'unlike')
					await tx
						.delete(chapterLikes)
						.where(
							and(
								eq(chapterLikes.userId, user.id),
								eq(chapterLikes.chapterId, item.chapterId),
								eq(chapterLikes.versionId, item.versionId)
							)
						);
				else
					await tx
						.insert(chapterLikes)
						.values({
							userId: user.id,
							chapterId: item.chapterId,
							versionId: item.versionId,
							createdAt: new Date()
						})
						.onConflictDoNothing();
			}

			const ownHistory = validHistory.length
				? await tx
						.select({ id: listeningHistory.id })
						.from(listeningHistory)
						.where(
							and(
								eq(listeningHistory.userId, user.id),
								inArray(
									listeningHistory.id,
									validHistory.map((item) => item.id)
								)
							)
						)
				: [];
			const ownHistoryIds = new Set(ownHistory.map((item) => item.id));
			for (const item of validHistory) {
				if (ownHistoryIds.has(item.id)) {
					await tx
						.update(listeningHistory)
						.set({
							endedAt: sql`GREATEST(${listeningHistory.endedAt}, ${item.endedAt.toISOString()}::timestamptz)`,
							endPositionSeconds: sql`CASE WHEN ${listeningHistory.endedAt} <= ${item.endedAt.toISOString()}::timestamptz THEN ${item.endPositionSeconds} ELSE ${listeningHistory.endPositionSeconds} END`,
							listenedSeconds: sql`GREATEST(${listeningHistory.listenedSeconds}, ${item.listenedSeconds})`,
							isCompleted: sql`${listeningHistory.isCompleted} OR ${item.isCompleted}`
						})
						.where(and(eq(listeningHistory.id, item.id), eq(listeningHistory.userId, user.id)));
				} else {
					await tx
						.insert(listeningHistory)
						.values({
							id: item.id,
							userId: user.id,
							chapterId: item.chapterId,
							versionId: item.versionId,
							startedAt: item.startedAt,
							endedAt: item.endedAt,
							startPositionSeconds: item.startPositionSeconds,
							endPositionSeconds: item.endPositionSeconds,
							listenedSeconds: item.listenedSeconds,
							isCompleted: item.isCompleted
						})
						.onConflictDoNothing();
					ownHistoryIds.add(item.id);
				}
			}

			let preferencesUpdated = false;
			if (preferencesUpdate) {
				const patchTs = preferencesUpdate.updatedAt ?? Date.now();
				const [existingPref] = await tx
					.select()
					.from(userPreferences)
					.where(eq(userPreferences.userId, user.id))
					.limit(1);

				const existingTimestamps: Record<string, number> = {
					...(existingPref?.fieldTimestamps ?? {})
				};
				const fallbackTs = existingPref?.updatedAt?.getTime() ?? 0;

				const nextFields: Record<string, unknown> = {};
				let maxAppliedTs = fallbackTs;
				for (const key of PREFERENCE_FIELD_KEYS) {
					const incoming = preferencesUpdate[key];
					if (incoming === undefined) continue;
					const incomingTs = preferencesUpdate.fieldTimestamps?.[key] ?? patchTs;
					const currentTs = existingTimestamps[key] ?? fallbackTs;
					if (incomingTs >= currentTs) {
						nextFields[key] = incoming;
						existingTimestamps[key] = incomingTs;
						maxAppliedTs = Math.max(maxAppliedTs, incomingTs);
					}
				}

				const nextUpdatedAt = new Date(Math.max(maxAppliedTs, patchTs));
				if (existingPref) {
					if (Object.keys(nextFields).length > 0) {
						await tx
							.update(userPreferences)
							.set({
								...nextFields,
								fieldTimestamps: existingTimestamps,
								updatedAt: nextUpdatedAt
							})
							.where(eq(userPreferences.userId, user.id));
						preferencesUpdated = true;
					}
				} else {
					await tx.insert(userPreferences).values({
						userId: user.id,
						...nextFields,
						fieldTimestamps: existingTimestamps,
						updatedAt: nextUpdatedAt
					});
					preferencesUpdated = true;
				}
			}

			return {
				progressCount: validProgress.length,
				bookmarksCount: validBookmarks.length,
				bookmarkIdMap,
				volumeLikesCount: validVolumeLikes.length,
				chapterLikesCount: validChapterLikes.length,
				historyCount: validHistory.length,
				preferencesUpdated,
				skipped
			};
		});

		if (result.skipped && errors.length < 5)
			errors.push('Some items referenced a missing chapter or volume');
		return json({ success: true, ...result, rejected: result.skipped, errors });
	} catch (error) {
		log.error('User data sync failed', error);
		return json({ error: 'Failed to sync data' }, { status: 500 });
	}
};
