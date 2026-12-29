import { fail, redirect, type ServerLoadEvent, type Actions } from '@sveltejs/kit';
import { isAdminRole } from '$lib/server/admin';
import { formText as text } from '$lib/shared/lib/form';
import { and, asc, eq, gte, inArray, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	broadcasts,
	broadcastItems,
	broadcastTimelineSegments,
	chapters,
	chapterAudioVersions,
	audioVersions,
	volumes,
	books
} from '$lib/server/db';
import { canCreateCommunityBroadcast } from '$lib/server/subscription-access';
import { deleteFromStorage, uploadImage } from '$lib/server/storage/r2';
import { maybeDeleteUnusedBroadcastCover } from '$lib/server/storage/r2-orphans';
import { loadFeatureSettings, loadUploadSettings } from '$lib/server/site-settings';
import {
	MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS,
	validateBroadcastScheduledStart
} from '$lib/entities/broadcast';
import { parseBroadcastStartDateTime } from '$lib/shared/lib/utils';
import {
	MAX_BROADCAST_ITEMS,
	parseBroadcastPlaylist,
	type BroadcastProgramEntry,
	type BroadcastPlaylistParseError
} from '$lib/entities/broadcast';
import { invalidateActiveBroadcastCache } from '$lib/server/broadcast-state';
import { getBroadcastEditCapabilities } from '$lib/server/broadcast-edit-policy';
import { authRedirectHref } from '$lib/shared/lib/protected-routes';
import { notifyBroadcastRescheduled } from '$lib/server/notifications';
import { loadBroadcastImageCoverOptions } from '$lib/server/broadcast-cover-options';
import { loadBroadcastPickerLibrary } from '$lib/server/broadcast-picker-library';

const MAX_CREATE_PER_DAY = 3;

async function userCanHost(userId: string, role: string | null | undefined): Promise<boolean> {
	return canCreateCommunityBroadcast(userId, role);
}

type BroadcastItemSnapshot = Omit<
	typeof broadcastItems.$inferInsert,
	'id' | 'broadcastId' | 'position' | 'createdAt'
>;

type BroadcastPlaylistValidation =
	{ ok: true; items: BroadcastItemSnapshot[] } | { ok: false; status: 400 | 404; error: string };

function playlistErrorMessage(error: BroadcastPlaylistParseError): string {
	switch (error) {
		case 'empty':
			return 'Выберите хотя бы одну главу';
		case 'too_many':
			return `В эфире может быть не больше ${MAX_BROADCAST_ITEMS} глав`;
		default:
			return 'Некорректный список глав';
	}
}

/** Validates every program entry against published chapters/volumes and voice versions. */
async function validateBroadcastPlaylist(
	items: BroadcastProgramEntry[]
): Promise<BroadcastPlaylistValidation> {
	const chapterIds = [...new Set(items.map((item) => item.chapterId))];
	const [chapterRows, versionRows] = await Promise.all([
		db
			.select({
				id: chapters.id,
				title: chapters.title,
				chapterNumber: chapters.chapterNumber,
				published: chapters.published,
				audioUrl: chapters.audioUrl,
				durationSeconds: chapters.durationSeconds,
				volumeId: volumes.id,
				volumeTitle: volumes.title,
				volumePublished: volumes.published,
				bookId: books.id,
				bookTitle: books.title
			})
			.from(chapters)
			.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
			.innerJoin(books, eq(volumes.bookId, books.id))
			.where(inArray(chapters.id, chapterIds)),
		db
			.select({
				chapterId: chapterAudioVersions.chapterId,
				versionId: chapterAudioVersions.versionId,
				audioUrl: chapterAudioVersions.audioUrl,
				durationSeconds: chapterAudioVersions.durationSeconds
			})
			.from(chapterAudioVersions)
			.innerJoin(audioVersions, eq(audioVersions.id, chapterAudioVersions.versionId))
			.where(inArray(chapterAudioVersions.chapterId, chapterIds))
	]);
	const chapterMap = new Map(chapterRows.map((chapter) => [chapter.id, chapter]));
	const versionMap = new Map(
		versionRows.map((version) => [`${version.chapterId}\u0000${version.versionId}`, version])
	);
	const snapshots: BroadcastItemSnapshot[] = [];
	for (const [index, item] of items.entries()) {
		const chapter = chapterMap.get(item.chapterId);
		if (!chapter || !chapter.published || !chapter.volumePublished) {
			return {
				ok: false,
				status: 404,
				error: `Глава №${index + 1} не найдена или ещё не опубликована`
			};
		}
		let audioUrl = chapter.audioUrl;
		let durationSeconds = chapter.durationSeconds;
		if (item.versionId !== 'default') {
			const version = versionMap.get(`${item.chapterId}\u0000${item.versionId}`);
			if (!version) {
				return {
					ok: false,
					status: 404,
					error: `Версия озвучки для главы №${index + 1} не найдена`
				};
			}
			audioUrl = version.audioUrl;
			durationSeconds = version.durationSeconds;
		}
		snapshots.push({
			chapterId: chapter.id,
			versionId: item.versionId,
			title: chapter.title,
			chapterNumber: chapter.chapterNumber,
			volumeId: chapter.volumeId,
			volumeTitle: chapter.volumeTitle,
			bookId: chapter.bookId,
			bookTitle: chapter.bookTitle,
			audioUrl,
			durationSeconds
		});
	}
	return { ok: true, items: snapshots };
}

function findLegacyEditingItem(
	library: Array<{
		title: string;
		volumes: Array<{
			title: string;
			chapters: Array<{
				id: string;
				title: string;
				chapterNumber: number;
				durationSeconds: number;
				versions: Array<{ versionId: string; durationSeconds: number }>;
			}>;
		}>;
	}>,
	chapterId: string,
	versionId: string
) {
	for (const book of library) {
		for (const volume of book.volumes) {
			const chapter = volume.chapters.find((candidate) => candidate.id === chapterId);
			if (!chapter) continue;
			const version = chapter.versions.find((candidate) => candidate.versionId === versionId);
			return {
				id: null as string | null,
				chapterId,
				versionId,
				title: chapter.title,
				chapterNumber: chapter.chapterNumber as number | null,
				volumeTitle: volume.title as string | null,
				bookTitle: book.title as string | null,
				durationSeconds: version?.durationSeconds ?? chapter.durationSeconds
			};
		}
	}
	return {
		id: null as string | null,
		chapterId,
		versionId,
		title: '' as string | null,
		chapterNumber: null as number | null,
		volumeTitle: null as string | null,
		bookTitle: null as string | null,
		durationSeconds: 0
	};
}

export async function loadBroadcastCreationOptions() {
	const library = await loadBroadcastPickerLibrary();
	const featureSettings = await loadFeatureSettings();
	const uploadSettings = await loadUploadSettings();
	const coverMap = new Map<string, string>();
	for (const book of library) if (book.coverUrl) coverMap.set(book.coverUrl, book.title);
	// Keep the old server order (global volume sort, number, title), not book grouping.
	const orderedVolumes = library
		.flatMap((book) => book.volumes.map((volume) => ({ book, volume })))
		.sort(
			(a, b) =>
				(a.volume.sortOrder ?? 0) - (b.volume.sortOrder ?? 0) ||
				(a.volume.volumeNumber ?? 0) - (b.volume.volumeNumber ?? 0) ||
				a.volume.title.localeCompare(b.volume.title)
		);
	for (const { book, volume } of orderedVolumes) {
		if (!volume.coverUrl) continue;
		coverMap.set(volume.coverUrl, `${book.title} · ${volume.title}`);
	}
	const r2CoverOptions = await loadBroadcastImageCoverOptions();
	for (const option of r2CoverOptions) {
		if (!coverMap.has(option.url)) coverMap.set(option.url, option.label);
	}
	return {
		library,
		coverOptions: [...coverMap.entries()].map(([url, label]) => ({ url, label })),
		coverUploadsEnabled: featureSettings.broadcastCoverUploads,
		coverMaxBytes: uploadSettings.imageMaxBytes,
		whatsAvailableItems: featureSettings.broadcastWhatsAvailableItems
	};
}

export async function loadBroadcastEditingState(
	editId: string,
	userId: string,
	library: Awaited<ReturnType<typeof loadBroadcastCreationOptions>>['library'],
	canEditAny = false
) {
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
			endedAt: broadcasts.endedAt,
			cancelledAt: broadcasts.cancelledAt,
			chatEnabled: broadcasts.chatEnabled,
			saveRecording: broadcasts.saveRecording,
			publishAfterEnd: broadcasts.publishAfterEnd,
			publishedAt: broadcasts.publishedAt
		})
		.from(broadcasts)
		.where(
			canEditAny
				? eq(broadcasts.id, editId)
				: and(eq(broadcasts.id, editId), eq(broadcasts.hostUserId, userId))
		)
		.limit(1);
	if (!row) return null;
	const editingItemRows = await db
		.select({
			id: broadcastItems.id,
			chapterId: broadcastItems.chapterId,
			versionId: broadcastItems.versionId,
			title: broadcastItems.title,
			chapterNumber: broadcastItems.chapterNumber,
			volumeTitle: broadcastItems.volumeTitle,
			bookTitle: broadcastItems.bookTitle,
			durationSeconds: broadcastItems.durationSeconds
		})
		.from(broadcastItems)
		.where(eq(broadcastItems.broadcastId, row.id))
		.orderBy(asc(broadcastItems.position), asc(broadcastItems.createdAt));
	const editingItems =
		editingItemRows.length > 0
			? editingItemRows
			: [findLegacyEditingItem(library, row.chapterId, row.versionId)];
	let lockedChapterIds: string[] = [];
	if (row.startedAt) {
		const referencedRows = await db
			.select({ itemId: broadcastTimelineSegments.itemId })
			.from(broadcastTimelineSegments)
			.where(eq(broadcastTimelineSegments.broadcastId, row.id));
		const referencedIds = new Set(referencedRows.map((segment) => segment.itemId));
		lockedChapterIds = [
			...new Set(
				editingItems
					.filter((item) => item.id && referencedIds.has(item.id))
					.map((item) => item.chapterId)
			)
		];
	}
	return {
		...row,
		scheduledStartAt: row.scheduledStartAt.toISOString(),
		cancelledAt: row.cancelledAt,
		lockedChapterIds,
		items: editingItems
	};
}

export const load = async ({ locals, url }: ServerLoadEvent) => {
	const currentUser = locals.user;
	if (!currentUser) {
		throw redirect(303, authRedirectHref('/broadcasts?create=1'));
	}
	if (!(await userCanHost(currentUser.id, currentUser.role))) {
		throw redirect(303, '/broadcasts');
	}

	const { library, coverOptions, coverUploadsEnabled, coverMaxBytes, whatsAvailableItems } =
		await loadBroadcastCreationOptions();

	const editId = url.searchParams.get('edit');
	let editing = null;
	if (editId) {
		editing = await loadBroadcastEditingState(editId, currentUser.id, library);
		if (!editing) throw redirect(303, '/broadcasts');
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
		coverUploadsEnabled,
		coverMaxBytes,
		whatsAvailableItems,
		editing,
		hasActive: Boolean(active)
	};
};

async function loadAllowedCovers(): Promise<Set<string>> {
	const [bookRows, volumeRows] = await Promise.all([
		db.select({ coverUrl: books.coverUrl }).from(books),
		db.select({ coverUrl: volumes.coverUrl }).from(volumes).where(eq(volumes.published, true))
	]);
	const allowed = new Set(
		[...bookRows, ...volumeRows]
			.map((row) => row.coverUrl)
			.filter((url): url is string => Boolean(url))
	);
	for (const option of await loadBroadcastImageCoverOptions()) allowed.add(option.url);
	return allowed;
}

export const actions = {
	createBroadcast: async ({ request, locals }) => {
		const currentUser = locals.user;
		if (!currentUser) return fail(401, { error: 'Требуется вход' });
		if (!(await userCanHost(currentUser.id, currentUser.role))) {
			return fail(403, { error: 'Нужна активная подписка' });
		}
		const form = await request.formData();
		const title = text(form, 'title', 255);
		const description = text(form, 'description', 4000);
		const chatEnabled = form.get('chatEnabled') !== 'false';
		const keepRecording = form.get('keepRecording') === 'true';
		const publishAfterEnd = form.get('publishAfterEnd') === 'true';
		const scheduled = parseBroadcastStartDateTime(
			text(form, 'scheduledStartAt', 64),
			text(form, 'scheduledStartAtIso', 64)
		);
		const parsedPlaylist = parseBroadcastPlaylist(form.get('items'), {
			chapterId: form.get('chapterId'),
			versionId: form.get('versionId')
		});
		if (!parsedPlaylist.ok) return fail(400, { error: playlistErrorMessage(parsedPlaylist.error) });
		if (!title) return fail(400, { error: 'Укажите название трансляции' });
		const scheduleError = validateBroadcastScheduledStart(scheduled, {
			maxDays: MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS
		});
		if (scheduleError || !scheduled) {
			return fail(400, { error: scheduleError ?? 'Укажите корректное время начала' });
		}
		const playlist = await validateBroadcastPlaylist(parsedPlaylist.items);
		if (!playlist.ok) return fail(playlist.status, { error: playlist.error });
		const plannedItems = playlist.items.map((item, position) => ({
			id: crypto.randomUUID(),
			position,
			item
		}));
		const firstPlannedItem = plannedItems[0];
		if (!firstPlannedItem) return fail(400, { error: playlistErrorMessage('empty') });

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
			await db.transaction(async (tx) => {
				const [inserted] = await tx
					.insert(broadcasts)
					.values({
						chapterId: firstPlannedItem.item.chapterId,
						title,
						description: description || null,
						coverUrl,
						coverBlurhash,
						scheduledStartAt: scheduled,
						versionId: firstPlannedItem.item.versionId,
						currentItemId: firstPlannedItem.id,
						saveRecording: keepRecording,
						publishAfterEnd,
						chatEnabled,
						hostUserId: currentUser.id,
						createdBy: currentUser.id
					})
					.returning({ id: broadcasts.id });
				if (!inserted) throw new Error('Не удалось создать трансляцию');
				await tx.insert(broadcastItems).values(
					plannedItems.map(({ id: itemId, position, item }) => ({
						id: itemId,
						broadcastId: inserted.id,
						position,
						...item
					}))
				);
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
		const isAdmin = isAdminRole(currentUser.role);
		const [existing] = await db
			.select()
			.from(broadcasts)
			.where(
				isAdmin
					? eq(broadcasts.id, id)
					: and(eq(broadcasts.id, id), eq(broadcasts.hostUserId, currentUser.id))
			)
			.limit(1);
		if (!existing) return fail(404, { error: 'Трансляция не найдена' });
		const editorMode = text(form, 'editorMode', 20);
		const capabilities = await getBroadcastEditCapabilities(currentUser, existing);
		if (!capabilities.canEdit) {
			return fail(403, { error: 'Нужна активная подписка для изменения трансляции' });
		}
		if (!capabilities.canEditProgram) {
			const title = text(form, 'title', 255);
			const description = text(form, 'description', 4000);
			if (!title) return fail(400, { error: 'Укажите название трансляции' });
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
				if (coverFile.size > limits.imageMaxBytes)
					return fail(400, { error: 'Обложка больше допустимого размера' });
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
				coverUrl = null;
				coverBlurhash = null;
			} else if (selectedCover && selectedCover !== existing.coverUrl) {
				const allowed = await loadAllowedCovers();
				if (!allowed.has(selectedCover))
					return fail(400, { error: 'Можно выбрать только обложку из R2' });
				coverUrl = selectedCover;
				coverBlurhash = null;
			}
			const publishRequested = form.get('publishAfterEnd') === 'true';
			if (publishRequested && !existing.saveRecording) {
				return fail(400, { error: 'Запись эфира не сохраняется — публиковать нечего' });
			}
			try {
				await db
					.update(broadcasts)
					.set({
						title,
						description: description || null,
						coverUrl,
						coverBlurhash,
						publishAfterEnd: publishRequested,
						publishedAt: publishRequested ? (existing.publishedAt ?? new Date()) : null,
						updatedAt: new Date()
					})
					.where(eq(broadcasts.id, id));
			} catch (error) {
				if (uploadedCoverKey) await deleteFromStorage(uploadedCoverKey).catch(() => {});
				throw error;
			}
			if (existing.coverUrl && existing.coverUrl !== coverUrl)
				await maybeDeleteUnusedBroadcastCover(existing.coverUrl, id);
			throw redirect(303, editorMode === 'admin' ? '/admin/broadcasts' : '/broadcasts?updated=1');
		}
		const title = text(form, 'title', 255);
		const description = text(form, 'description', 4000);
		const chatEnabled = capabilities.canEditSettings
			? form.get('chatEnabled') !== 'false'
			: existing.chatEnabled;
		const keepRecording = capabilities.canEditSettings
			? form.get('keepRecording') === 'true'
			: existing.saveRecording;
		const publishAfterEnd = capabilities.canEditSettings
			? form.get('publishAfterEnd') === 'true'
			: existing.publishAfterEnd;
		const scheduled = parseBroadcastStartDateTime(
			text(form, 'scheduledStartAt', 64),
			text(form, 'scheduledStartAtIso', 64)
		);
		const parsedPlaylist = parseBroadcastPlaylist(form.get('items'), {
			chapterId: form.get('chapterId'),
			versionId: form.get('versionId')
		});
		if (!parsedPlaylist.ok) return fail(400, { error: playlistErrorMessage(parsedPlaylist.error) });
		if (!title || !scheduled) {
			return fail(400, { error: 'Заполните название и время' });
		}
		if (capabilities.canEditSchedule) {
			const scheduleError = validateBroadcastScheduledStart(scheduled, {
				maxDays: MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS
			});
			if (scheduleError) return fail(400, { error: scheduleError });
		}
		const playlist = await validateBroadcastPlaylist(parsedPlaylist.items);
		if (!playlist.ok) return fail(playlist.status, { error: playlist.error });
		const programItems = playlist.items;
		const firstItem = programItems[0];
		if (!firstItem) return fail(400, { error: playlistErrorMessage('empty') });

		const existingItems = await db
			.select({
				id: broadcastItems.id,
				chapterId: broadcastItems.chapterId,
				versionId: broadcastItems.versionId
			})
			.from(broadcastItems)
			.where(eq(broadcastItems.broadcastId, id))
			.orderBy(asc(broadcastItems.position), asc(broadcastItems.createdAt));
		const referencedRows = await db
			.select({ itemId: broadcastTimelineSegments.itemId })
			.from(broadcastTimelineSegments)
			.where(eq(broadcastTimelineSegments.broadcastId, id));
		const referencedIds = new Set(referencedRows.map((segment) => segment.itemId));
		if (referencedIds.size > 0) {
			const protectedKeys = new Set(
				existingItems
					.filter((item) => referencedIds.has(item.id))
					.map((item) => item.chapterId + '\u0000' + item.versionId)
			);
			const nextKeys = new Set(
				programItems.map((item) => item.chapterId + '\u0000' + item.versionId)
			);
			for (const key of protectedKeys) {
				if (!nextKeys.has(key)) {
					return fail(400, { error: 'Главы, которые уже включались в эфире, изменить нельзя' });
				}
			}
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
			await db.transaction(async (tx) => {
				let currentItemId = existing.currentItemId;
				if (capabilities.canEditProgram) {
					// Reuse existing rows where possible so ids referenced elsewhere stay valid.
					const existingByKey = new Map<
						string,
						Array<{ id: string; chapterId: string; versionId: string }>
					>();
					for (const item of existingItems) {
						const key = `${item.chapterId}\u0000${item.versionId}`;
						const bucket = existingByKey.get(key);
						if (bucket) bucket.push(item);
						else existingByKey.set(key, [item]);
					}
					const kept: Array<{ id: string; position: number; item: BroadcastItemSnapshot }> = [];
					const inserted: Array<{ id: string; position: number; item: BroadcastItemSnapshot }> = [];
					let firstProgramItemId: string | null = null;
					programItems.forEach((item, position) => {
						const bucket = existingByKey.get(`${item.chapterId}\u0000${item.versionId}`);
						const reused = bucket?.shift();
						const id = reused?.id ?? crypto.randomUUID();
						if (position === 0) firstProgramItemId = id;
						const entry = { id, position, item };
						if (reused) kept.push(entry);
						else inserted.push(entry);
					});
					const keptIds = new Set(kept.map((entry) => entry.id));
					const removedIds = existingItems
						.filter((item) => !keptIds.has(item.id))
						.map((item) => item.id);
					for (const entry of kept) {
						await tx
							.update(broadcastItems)
							.set({
								chapterId: entry.item.chapterId,
								versionId: entry.item.versionId,
								position: entry.position,
								title: entry.item.title,
								chapterNumber: entry.item.chapterNumber,
								volumeId: entry.item.volumeId,
								volumeTitle: entry.item.volumeTitle,
								bookId: entry.item.bookId,
								bookTitle: entry.item.bookTitle,
								audioUrl: entry.item.audioUrl,
								durationSeconds: entry.item.durationSeconds
							})
							.where(and(eq(broadcastItems.id, entry.id), eq(broadcastItems.broadcastId, id)));
					}
					if (inserted.length > 0) {
						await tx.insert(broadcastItems).values(
							inserted.map(({ id: itemId, position, item }) => ({
								id: itemId,
								broadcastId: id,
								position,
								...item
							}))
						);
					}
					if (removedIds.length > 0) {
						await tx
							.delete(broadcastItems)
							.where(
								and(eq(broadcastItems.broadcastId, id), inArray(broadcastItems.id, removedIds))
							);
					}
					if (!existing.startedAt) currentItemId = firstProgramItemId;
				} else if (!currentItemId) {
					currentItemId = existingItems[0]?.id ?? null;
				}

				await tx
					.update(broadcasts)
					.set({
						chapterId: firstItem.chapterId,
						title,
						description: description || null,
						coverUrl,
						coverBlurhash,
						scheduledStartAt: scheduled,
						versionId: firstItem.versionId,
						currentItemId,
						saveRecording: keepRecording,
						publishAfterEnd,
						chatEnabled,
						cancelledAt: null,
						updatedAt: new Date()
					})
					.where(eq(broadcasts.id, id));
			});
		} catch (err) {
			if (uploadedCoverKey) {
				await deleteFromStorage(uploadedCoverKey).catch(() => {});
			}
			throw err;
		}
		invalidateActiveBroadcastCache(id);
		if (existing.coverUrl && existing.coverUrl !== coverUrl) {
			await maybeDeleteUnusedBroadcastCover(existing.coverUrl, id);
		}
		if (existing.scheduledStartAt.getTime() !== scheduled.getTime()) {
			try {
				await notifyBroadcastRescheduled({
					broadcastId: id,
					title,
					hostUserId: existing.hostUserId,
					hostName: currentUser.name,
					description: description || null,
					coverUrl,
					previousStartAt: existing.scheduledStartAt,
					scheduledStartAt: scheduled
				});
			} catch {
				// The broadcast save must not fail if an auxiliary notification cannot be stored.
			}
		}
		throw redirect(303, editorMode === 'admin' ? '/admin/broadcasts' : '/broadcasts?updated=1');
	}
} satisfies Actions;

export type BroadcastsNewPageData = Awaited<ReturnType<typeof load>>;
export type BroadcastsNewActionData = import('@sveltejs/kit').AwaitedActions<typeof actions> | null;
