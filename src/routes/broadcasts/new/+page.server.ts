import { fail, redirect } from '@sveltejs/kit';
import { and, asc, eq, gte, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	broadcasts,
	chapters,
	chapterAudioVersions,
	audioVersions,
	volumes,
	books
} from '$lib/server/db/schema';
import { canCreateCommunityBroadcast } from '$lib/server/subscription-access';
import { deleteFromStorage, uploadImage } from '$lib/server/storage/r2';
import { maybeDeleteUnusedBroadcastCover } from '$lib/server/storage/r2-orphans';
import { loadFeatureSettings, loadUploadSettings } from '$lib/server/site-settings';
import {
	MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS,
	validateBroadcastScheduledStart
} from '$lib/broadcasts/domain';
import { parseBroadcastStartDateTime } from '$lib/utils/time';
import type { Actions, PageServerLoad } from './$types';

const MAX_CREATE_PER_DAY = 3;

function text(form: FormData, key: string, maxLength = 5000): string {
	return String(form.get(key) ?? '')
		.trim()
		.slice(0, maxLength);
}

async function userCanHost(userId: string, role: string | null | undefined): Promise<boolean> {
	return canCreateCommunityBroadcast(userId, role);
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const currentUser = locals.user;
	if (!currentUser) {
		throw redirect(303, '/auth?from=' + encodeURIComponent('/broadcasts/new'));
	}
	if (!(await userCanHost(currentUser.id, currentUser.role))) {
		throw redirect(303, '/broadcasts');
	}

	const [bookRows, volumeRows, chapterRows, versionRows] = await Promise.all([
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
			.where(eq(volumes.published, true))
			.orderBy(asc(volumes.sortOrder), asc(volumes.volumeNumber), asc(volumes.title)),
		db
			.select({
				id: chapters.id,
				volumeId: chapters.volumeId,
				title: chapters.title,
				chapterNumber: chapters.chapterNumber,
				durationSeconds: chapters.durationSeconds
			})
			.from(chapters)
			.where(eq(chapters.published, true))
			.orderBy(asc(chapters.chapterNumber), asc(chapters.title)),
		db
			.select({
				chapterId: chapterAudioVersions.chapterId,
				versionId: chapterAudioVersions.versionId,
				title: chapterAudioVersions.title,
				durationSeconds: chapterAudioVersions.durationSeconds,
				label: audioVersions.label
			})
			.from(chapterAudioVersions)
			.innerJoin(audioVersions, eq(audioVersions.id, chapterAudioVersions.versionId))
			.innerJoin(chapters, eq(chapters.id, chapterAudioVersions.chapterId))
			.where(eq(chapters.published, true))
			.orderBy(asc(audioVersions.sortOrder), asc(chapterAudioVersions.createdAt))
	]);

	const library = bookRows.map((book) => ({
		...book,
		volumes: volumeRows
			.filter((volume) => volume.bookId === book.id)
			.map((volume) => ({
				...volume,
				chapters: chapterRows
					.filter((chapter) => chapter.volumeId === volume.id)
					.map((chapter) => ({
						...chapter,
						versions: versionRows
							.filter((version) => version.chapterId === chapter.id)
							.map((version) => ({
								versionId: version.versionId,
								title: version.title,
								label: version.label,
								durationSeconds: version.durationSeconds
							}))
					}))
			}))
	}));

	const featureSettings = await loadFeatureSettings();
	const uploadSettings = await loadUploadSettings();
	const coverMap = new Map<string, string>();
	const bookTitles = new Map(bookRows.map((book) => [book.id, book.title]));
	for (const book of bookRows) if (book.coverUrl) coverMap.set(book.coverUrl, book.title);
	for (const volume of volumeRows) {
		if (!volume.coverUrl) continue;
		const bookTitle = bookTitles.get(volume.bookId);
		coverMap.set(volume.coverUrl, bookTitle ? `${bookTitle} · ${volume.title}` : volume.title);
	}
	const coverOptions = [...coverMap.entries()].map(([url, label]) => ({ url, label }));

	const editId = url.searchParams.get('edit');
	let editing = null;
	if (editId) {
		const [row] = await db
			.select({
				id: broadcasts.id,
				chapterId: broadcasts.chapterId,
				title: broadcasts.title,
				description: broadcasts.description,
				coverUrl: broadcasts.coverUrl,
				scheduledStartAt: broadcasts.scheduledStartAt,
				versionId: broadcasts.versionId,
				startedAt: broadcasts.startedAt,
				chatEnabled: broadcasts.chatEnabled,
				saveRecording: broadcasts.saveRecording
			})
			.from(broadcasts)
			.where(and(eq(broadcasts.id, editId), eq(broadcasts.hostUserId, currentUser.id)))
			.limit(1);
		if (!row || row.startedAt) throw redirect(303, '/broadcasts');
		editing = { ...row, scheduledStartAt: row.scheduledStartAt.toISOString() };
	}

	const [active] = editId
		? [null]
		: await db
				.select({ id: broadcasts.id })
				.from(broadcasts)
				.where(and(eq(broadcasts.hostUserId, currentUser.id), isNull(broadcasts.endedAt)))
				.limit(1);

	return {
		library,
		coverOptions,
		coverUploadsEnabled: featureSettings.broadcastCoverUploads,
		coverMaxBytes: uploadSettings.imageMaxBytes,
		editing,
		hasActive: Boolean(active)
	};
};

async function loadAllowedCovers(): Promise<Set<string>> {
	const [bookRows, volumeRows] = await Promise.all([
		db.select({ coverUrl: books.coverUrl }).from(books),
		db.select({ coverUrl: volumes.coverUrl }).from(volumes).where(eq(volumes.published, true))
	]);
	return new Set(
		[...bookRows, ...volumeRows]
			.map((row) => row.coverUrl)
			.filter((url): url is string => Boolean(url))
	);
}

export const actions: Actions = {
	createBroadcast: async ({ request, locals }) => {
		const currentUser = locals.user;
		if (!currentUser) return fail(401, { error: 'Требуется вход' });
		if (!(await userCanHost(currentUser.id, currentUser.role))) {
			return fail(403, { error: 'Нужна активная подписка' });
		}
		const form = await request.formData();
		const chapterId = text(form, 'chapterId', 128);
		const title = text(form, 'title', 255);
		const description = text(form, 'description', 4000);
		const chatEnabled = form.get('chatEnabled') !== 'false';
		const keepRecording = form.get('keepRecording') === 'true';
		const scheduled = parseBroadcastStartDateTime(
			text(form, 'scheduledStartAt', 64),
			text(form, 'scheduledStartAtIso', 64)
		);
		if (!chapterId || !title) return fail(400, { error: 'Выберите главу и укажите название' });
		const scheduleError = validateBroadcastScheduledStart(scheduled, {
			maxDays: MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS
		});
		if (scheduleError || !scheduled) {
			return fail(400, { error: scheduleError ?? 'Укажите корректное время начала' });
		}

		const [chapter] = await db
			.select({
				id: chapters.id,
				published: chapters.published,
				volumePublished: volumes.published
			})
			.from(chapters)
			.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
			.where(eq(chapters.id, chapterId))
			.limit(1);
		if (!chapter || !chapter.published || !chapter.volumePublished) {
			return fail(404, { error: 'Глава не найдена или ещё не опубликована' });
		}
		const versionId = text(form, 'versionId', 64) || 'default';
		if (versionId !== 'default') {
			const [version] = await db
				.select({ id: chapterAudioVersions.id })
				.from(chapterAudioVersions)
				.where(
					and(
						eq(chapterAudioVersions.chapterId, chapterId),
						eq(chapterAudioVersions.versionId, versionId)
					)
				)
				.limit(1);
			if (!version) return fail(404, { error: 'Версия озвучки не найдена' });
		}

		const [active] = await db
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(and(eq(broadcasts.hostUserId, currentUser.id), isNull(broadcasts.endedAt)))
			.limit(1);
		if (active) {
			return fail(400, { error: 'У вас уже есть активная или запланированная трансляция' });
		}
		const dayStart = new Date();
		dayStart.setHours(0, 0, 0, 0);
		const today = await db
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(and(eq(broadcasts.hostUserId, currentUser.id), gte(broadcasts.createdAt, dayStart)));
		if (today.length >= MAX_CREATE_PER_DAY) {
			return fail(400, { error: 'Не больше 3 трансляций в день' });
		}

		let coverUrl: string | null = null;
		let coverBlurhash: string | null = null;
		let uploadedCoverKey: string | null = null;
		const settings = await loadFeatureSettings();
		const coverFile = form.get('coverFile');
		const selectedCover = text(form, 'coverUrl', 1024);
		if (coverFile instanceof File && coverFile.size > 0) {
			if (!settings.broadcastCoverUploads) {
				return fail(400, {
					error: 'Загрузка своей обложки отключена. Выберите готовую обложку из R2.'
				});
			}
			const limits = await loadUploadSettings();
			if (coverFile.size > limits.imageMaxBytes) {
				return fail(400, { error: 'Обложка больше допустимого размера' });
			}
			try {
				const uploaded = await uploadImage(Buffer.from(await coverFile.arrayBuffer()), {
					folder: 'broadcasts',
					maxBytes: limits.imageMaxBytes
				});
				coverUrl = uploaded.url;
				coverBlurhash = uploaded.blurhash;
				uploadedCoverKey = uploaded.key;
			} catch (error) {
				return fail(400, {
					error: error instanceof Error ? error.message : 'Не удалось загрузить обложку'
				});
			}
		} else if (selectedCover) {
			const allowed = await loadAllowedCovers();
			if (!allowed.has(selectedCover)) {
				return fail(400, { error: 'Можно выбрать только обложку из R2' });
			}
			coverUrl = selectedCover;
		}

		try {
			await db.insert(broadcasts).values({
				chapterId,
				title,
				description: description || null,
				coverUrl,
				coverBlurhash,
				scheduledStartAt: scheduled,
				versionId,
				saveRecording: keepRecording,
				publishAfterEnd: keepRecording,
				chatEnabled,
				hostUserId: currentUser.id,
				createdBy: currentUser.id
			});
		} catch (err) {
			if (uploadedCoverKey) {
				await deleteFromStorage(uploadedCoverKey).catch(() => {});
			}
			throw err;
		}
		throw redirect(303, '/broadcasts?created=1');
	},

	updateBroadcast: async ({ request, locals }) => {
		const currentUser = locals.user;
		if (!currentUser) return fail(401, { error: 'Требуется вход' });
		if (!(await userCanHost(currentUser.id, currentUser.role))) {
			return fail(403, { error: 'Нужна активная подписка' });
		}
		const form = await request.formData();
		const id = text(form, 'id', 36);
		const [existing] = await db
			.select()
			.from(broadcasts)
			.where(and(eq(broadcasts.id, id), eq(broadcasts.hostUserId, currentUser.id)))
			.limit(1);
		if (!existing) return fail(404, { error: 'Трансляция не найдена' });
		if (existing.startedAt) {
			return fail(400, { error: 'Трансляция уже началась' });
		}
		const chapterId = text(form, 'chapterId', 128);
		const title = text(form, 'title', 255);
		const description = text(form, 'description', 4000);
		const chatEnabled = form.get('chatEnabled') !== 'false';
		const keepRecording = form.get('keepRecording') === 'true';
		const scheduled = parseBroadcastStartDateTime(
			text(form, 'scheduledStartAt', 64),
			text(form, 'scheduledStartAtIso', 64)
		);
		if (!chapterId || !title || !scheduled) {
			return fail(400, { error: 'Заполните главу, название и время' });
		}
		const scheduleError = validateBroadcastScheduledStart(scheduled, {
			maxDays: MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS
		});
		if (scheduleError) {
			return fail(400, { error: scheduleError });
		}
		const [chapter] = await db
			.select({
				id: chapters.id,
				published: chapters.published,
				volumePublished: volumes.published
			})
			.from(chapters)
			.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
			.where(eq(chapters.id, chapterId))
			.limit(1);
		if (!chapter || !chapter.published || !chapter.volumePublished) {
			return fail(404, { error: 'Глава не найдена или ещё не опубликована' });
		}
		const versionId = text(form, 'versionId', 64) || 'default';
		if (versionId !== 'default') {
			const [version] = await db
				.select({ id: chapterAudioVersions.id })
				.from(chapterAudioVersions)
				.where(
					and(
						eq(chapterAudioVersions.chapterId, chapterId),
						eq(chapterAudioVersions.versionId, versionId)
					)
				)
				.limit(1);
			if (!version) return fail(404, { error: 'Версия озвучки не найдена' });
		}

		let coverUrl = existing.coverUrl;
		let coverBlurhash = existing.coverBlurhash;
		let uploadedCoverKey: string | null = null;
		const settings = await loadFeatureSettings();
		const coverFile = form.get('coverFile');
		const selectedCover = text(form, 'coverUrl', 1024);
		const removeCover = form.get('removeCover') === 'true';
		if (coverFile instanceof File && coverFile.size > 0) {
			if (!settings.broadcastCoverUploads) {
				return fail(400, {
					error: 'Загрузка своей обложки отключена. Выберите готовую обложку из R2.'
				});
			}
			const limits = await loadUploadSettings();
			if (coverFile.size > limits.imageMaxBytes) {
				return fail(400, { error: 'Обложка больше допустимого размера' });
			}
			try {
				const uploaded = await uploadImage(Buffer.from(await coverFile.arrayBuffer()), {
					folder: 'broadcasts',
					maxBytes: limits.imageMaxBytes
				});
				coverUrl = uploaded.url;
				coverBlurhash = uploaded.blurhash;
				uploadedCoverKey = uploaded.key;
			} catch (error) {
				return fail(400, {
					error: error instanceof Error ? error.message : 'Не удалось загрузить обложку'
				});
			}
		} else if (removeCover) {
			// Explicit "Без обложки" in the cover gallery; previously an empty value
			// silently kept the old cover when editing.
			coverUrl = null;
			coverBlurhash = null;
		} else if (selectedCover && selectedCover !== existing.coverUrl) {
			const allowed = await loadAllowedCovers();
			if (!allowed.has(selectedCover)) {
				return fail(400, { error: 'Можно выбрать только обложку из R2' });
			}
			coverUrl = selectedCover;
			coverBlurhash = null;
		}
		try {
			await db
				.update(broadcasts)
				.set({
					chapterId,
					title,
					description: description || null,
					coverUrl,
					coverBlurhash,
					scheduledStartAt: scheduled,
					versionId,
					saveRecording: keepRecording,
					publishAfterEnd: keepRecording,
					chatEnabled,
					updatedAt: new Date()
				})
				.where(eq(broadcasts.id, id));
		} catch (err) {
			if (uploadedCoverKey) {
				await deleteFromStorage(uploadedCoverKey).catch(() => {});
			}
			throw err;
		}
		if (existing.coverUrl && existing.coverUrl !== coverUrl) {
			await maybeDeleteUnusedBroadcastCover(existing.coverUrl, id);
		}
		throw redirect(303, '/broadcasts?updated=1');
	}
};
