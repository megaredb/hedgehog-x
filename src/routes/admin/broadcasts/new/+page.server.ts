import { fail, redirect } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	books,
	broadcastItems,
	broadcasts,
	chapters,
	chapterAudioVersions,
	volumes
} from '$lib/server/db/schema';
import { requireAdmin } from '$lib/server/admin';
import { validateBroadcastScheduledStart } from '$lib/broadcasts/domain';
import { parseBroadcastPlaylist } from '$lib/broadcasts/playlist';
import { parseBroadcastStartDateTime } from '$lib/utils/time';
import { invalidateActiveBroadcastCache } from '$lib/server/broadcast-state';
import type { PickerBook } from '$lib/components/broadcasts/chapter-picker-search';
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

async function loadAdminLibrary(): Promise<PickerBook[]> {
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
				durationSeconds: chapters.durationSeconds
			})
			.from(chapters)
			.orderBy(asc(chapters.chapterNumber), asc(chapters.title))
	]);
	return bookRows.map((book) => ({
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
}

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	return { library: await loadAdminLibrary() };
};

export const actions: Actions = {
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
};
