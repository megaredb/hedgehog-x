import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import {
	chapterLikes,
	volumeLikes,
	listeningProgress,
	listeningHistory,
	bookmarks,
	chapters,
	volumes
} from '$lib/server/db/schema';
import { createLogger } from '$lib/logger';
import { normalizeVersionId } from '$lib/audio-version';
import { resolveBookmarkId } from '$lib/server/bookmark-id';
import { boundedText as text, timestampSeconds as time } from '$lib/utils/validation';
import type { RequestHandler } from './$types';

const log = createLogger('UserSyncAPI');
const MAX_ITEMS = 100;
const MAX_BODY_BYTES = 1024 * 1024;
const RATE_LIMIT = 120;
const RATE_WINDOW_MS = 60_000;
const buckets = new Map<string, { count: number; resetAt: number }>();

function allowRequest(key: string): boolean {
	const now = Date.now();
	const bucket = buckets.get(key);
	if (!bucket || bucket.resetAt <= now) {
		buckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
		if (buckets.size > 5000) {
			for (const [k, value] of buckets) if (value.resetAt <= now) buckets.delete(k);
		}
		return true;
	}
	if (bucket.count >= RATE_LIMIT) return false;
	bucket.count++;
	return true;
}

export const GET: RequestHandler = async ({ locals }) => {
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

	const [userChapterLikes, userVolumeLikes, userProgress, userBookmarks, userHistory] =
		await Promise.all([
			db.select().from(chapterLikes).where(eq(chapterLikes.userId, user.id)).limit(5000),
			db.select().from(volumeLikes).where(eq(volumeLikes.userId, user.id)).limit(2000),
			db.select().from(listeningProgress).where(eq(listeningProgress.userId, user.id)).limit(5000),
			db.select().from(bookmarks).where(eq(bookmarks.userId, user.id)).limit(2000),
			db
				.select()
				.from(listeningHistory)
				.where(eq(listeningHistory.userId, user.id))
				.orderBy(desc(listeningHistory.endedAt))
				.limit(500)
		]);

	return json(
		{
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
				versionId: bookmark.versionId,
				timestampSeconds: bookmark.timestampSeconds,
				endTimestampSeconds: bookmark.endTimestampSeconds ?? null,
				note: bookmark.note || '',
				createdAt: bookmark.createdAt?.getTime() || 0
			}))
		},
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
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
		versionId: string;
		timestampSeconds: number;
		endTimestampSeconds: number | null;
		note: string;
		action: 'upsert' | 'delete';
	}> = [];
	for (const raw of Array.isArray(source.bookmarkUpdates) ? source.bookmarkUpdates : []) {
		const item = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
		const id = text(item?.id);
		const chapterId = text(item?.chapterId);
		const timestampSeconds = time(item?.timestampSeconds);
		const endTimestampSeconds =
			item?.endTimestampSeconds === null || item?.endTimestampSeconds === undefined
				? null
				: time(item.endTimestampSeconds);
		const note = typeof item?.note === 'string' ? item.note.slice(0, 500) : '';
		const broadcastId =
			typeof item?.broadcastId === 'string' ? text(item.broadcastId, 128) || null : null;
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
			const knownChapters = chapterIds.length
				? await tx
						.select({ id: chapters.id })
						.from(chapters)
						.where(inArray(chapters.id, chapterIds))
				: [];
			const knownVolumes = volumeIds.length
				? await tx.select({ id: volumes.id }).from(volumes).where(inArray(volumes.id, volumeIds))
				: [];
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
			const validBookmarks = bookmarkUpdates.filter(
				(item) => item.action === 'delete' || knownChapterIds.has(item.chapterId)
			);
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

			const ownBookmarks = await tx
				.select({ id: bookmarks.id })
				.from(bookmarks)
				.where(eq(bookmarks.userId, user.id));
			const ownBookmarkIds = new Set(ownBookmarks.map((item) => item.id));
			for (const item of validBookmarks) {
				if (item.action === 'delete') {
					await tx
						.delete(bookmarks)
						.where(and(eq(bookmarks.id, item.id), eq(bookmarks.userId, user.id)));
					ownBookmarkIds.delete(item.id);
				} else if (ownBookmarkIds.has(item.id)) {
					await tx
						.update(bookmarks)
						.set({
							broadcastId: item.broadcastId,
							versionId: item.versionId,
							timestampSeconds: item.timestampSeconds,
							endTimestampSeconds: item.endTimestampSeconds,
							note: item.note
						})
						.where(and(eq(bookmarks.id, item.id), eq(bookmarks.userId, user.id)));
				} else {
					// A guest bookmark may carry an id owned by another account. Reassign
					// instead of failing the whole sync transaction with a PK conflict.
					const bookmarkId = resolveBookmarkId(item.id, ownBookmarkIds);
					await tx.insert(bookmarks).values({
						id: bookmarkId,
						userId: user.id,
						chapterId: item.chapterId,
						broadcastId: item.broadcastId,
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
							endPositionSeconds: item.endPositionSeconds,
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

			return {
				progressCount: validProgress.length,
				bookmarksCount: validBookmarks.length,
				volumeLikesCount: validVolumeLikes.length,
				chapterLikesCount: validChapterLikes.length,
				historyCount: validHistory.length,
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
