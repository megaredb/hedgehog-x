import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastStickerPacks, broadcastStickers } from '$lib/server/db/schema';
import { isUniqueViolation } from '$lib/server/db/errors';
import { createLogger } from '$lib/shared/lib/logger';
import {
	TELEGRAM_STICKER_MAX_BYTES,
	parseTelegramStickerLink,
	planTelegramStickerSync,
	telegramStickerFormat,
	validateTelegramStickerSet,
	type TelegramStickerPackPreview
} from '$lib/entities/broadcast/telegram-stickers';
import {
	downloadTelegramFile,
	getFile,
	getStickerSet,
	TelegramApiError,
	type TelegramSticker
} from '$lib/server/telegram/api';
import { validateTelegramStickerPayload } from '$lib/server/telegram/sticker-files';
import { uploadAndCatalogFile } from '$lib/server/storage/media-catalog';

const log = createLogger('BroadcastStickerImport');
const RETRYABLE_ATTEMPTS = 3;

export type TelegramStickerPreviewResult =
	{ ok: true; preview: TelegramStickerPackPreview } | { ok: false; error: string };

export type StartTelegramStickerImportResult =
	| { ok: true; packId: string; created: boolean; alreadyImporting: boolean }
	| { ok: false; error: string };

export type ResumeTelegramStickerImportResult =
	{ ok: true; packId: string; queued: boolean } | { ok: false; error: string };

const activeRuns = new Map<string, Promise<void>>();

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTelegramRetry<T>(operation: () => Promise<T>): Promise<T> {
	for (let attempt = 1; ; attempt += 1) {
		try {
			return await operation();
		} catch (error) {
			if (
				!(error instanceof TelegramApiError) ||
				error.status !== 429 ||
				attempt >= RETRYABLE_ATTEMPTS
			) {
				throw error;
			}
			const waitMs = Math.min(30_000, Math.max(1, error.retryAfter ?? 1) * 1000);
			log.warn('Telegram rate limit during sticker import; retrying', waitMs);
			await sleep(waitMs);
		}
	}
}

function friendlyTelegramError(error: unknown): string {
	if (error instanceof TelegramApiError) {
		const normalized = error.description.toLowerCase().replace(/[_-]+/g, ' ');
		if (error.status === 429) {
			return error.retryAfter
				? `Telegram просит подождать ${error.retryAfter} с и повторить импорт.`
				: 'Telegram временно ограничил запросы. Повторите импорт позже.';
		}
		if (normalized.includes('sticker set') && normalized.includes('not found')) {
			return 'Набор стикеров Telegram не найден.';
		}
		if (error.status === 401 || error.status === 404) {
			return 'Не удалось обратиться к Telegram. Проверьте настройки бота.';
		}
		return error.description.slice(0, 300) || 'Ошибка Telegram API.';
	}
	if (error instanceof Error) {
		if (error.message.includes('R2 is not configured')) {
			return 'R2 не настроен — импорт стикеров недоступен.';
		}
		return error.message.slice(0, 300);
	}
	return 'Не удалось импортировать набор.';
}

function normalizeEmoji(value: string | undefined): string | null {
	const trimmed = value?.trim();
	if (!trimmed) return null;
	return Array.from(trimmed).slice(0, 8).join('') || null;
}

async function findPackBySetName(name: string) {
	const [pack] = await db
		.select({
			id: broadcastStickerPacks.id,
			title: broadcastStickerPacks.title,
			lastSyncedAt: broadcastStickerPacks.lastSyncedAt
		})
		.from(broadcastStickerPacks)
		.where(eq(broadcastStickerPacks.telegramSetName, name))
		.limit(1);
	return pack ?? null;
}

export async function previewTelegramStickerPack(
	input: string
): Promise<TelegramStickerPreviewResult> {
	const parsed = parseTelegramStickerLink(input);
	if (!parsed.ok) return { ok: false, error: parsed.error };

	let set;
	try {
		set = await getStickerSet(parsed.name);
	} catch (error) {
		return { ok: false, error: friendlyTelegramError(error) };
	}
	const validation = validateTelegramStickerSet(set);
	if (!validation.ok) return validation;
	const existing = await findPackBySetName(set.name);
	return {
		ok: true,
		preview: {
			...validation.summary,
			existingPackId: existing?.id ?? null,
			existingPackTitle: existing?.title ?? null
		}
	};
}
export const TELEGRAM_STICKER_IMPORT_LEASE_MS = 2 * 60 * 1000;
const STICKER_IMPORT_HEARTBEAT_MS = 30 * 1000;

interface StickerImportLease {
	packId: string;
	leaseOwner: string;
	uploadedBy: string | null;
}

function newStickerLeaseOwner(): string {
	return 'sticker-' + process.pid + '-' + randomUUID().slice(0, 12);
}

function stickerLeaseWhere(packId: string, leaseOwner: string) {
	return and(
		eq(broadcastStickerPacks.id, packId),
		eq(broadcastStickerPacks.importLeaseOwner, leaseOwner)
	);
}

export async function acquireTelegramStickerImportLease(
	packId: string,
	uploadedBy: string | null,
	now = new Date()
): Promise<StickerImportLease | null> {
	const leaseOwner = newStickerLeaseOwner();
	const [row] = await db
		.update(broadcastStickerPacks)
		.set({
			importState: 'importing',
			importError: null,
			importLeaseOwner: leaseOwner,
			importLeaseExpiresAt: new Date(now.getTime() + TELEGRAM_STICKER_IMPORT_LEASE_MS),
			...(uploadedBy ? { importUploadedBy: uploadedBy } : {})
		})
		.where(
			and(
				eq(broadcastStickerPacks.id, packId),
				eq(broadcastStickerPacks.source, 'telegram'),
				or(
					ne(broadcastStickerPacks.importState, 'importing'),
					isNull(broadcastStickerPacks.importLeaseExpiresAt),
					lte(broadcastStickerPacks.importLeaseExpiresAt, now)
				)
			)
		)
		.returning({ importUploadedBy: broadcastStickerPacks.importUploadedBy });
	if (!row) return null;
	return { packId, leaseOwner, uploadedBy: uploadedBy ?? row.importUploadedBy ?? null };
}

export async function startTelegramStickerImport(input: {
	url: string;
	title?: string | null;
	uploadedBy?: string | null;
}): Promise<StartTelegramStickerImportResult> {
	const parsed = parseTelegramStickerLink(input.url);
	if (!parsed.ok) return { ok: false, error: parsed.error };
	const requestedTitle = input.title?.trim() ?? '';
	if (requestedTitle.length > 120) {
		return { ok: false, error: 'Название набора не должно превышать 120 символов.' };
	}

	let set;
	try {
		set = await getStickerSet(parsed.name);
	} catch (error) {
		return { ok: false, error: friendlyTelegramError(error) };
	}
	const validation = validateTelegramStickerSet(set);
	if (!validation.ok) return validation;

	const existing = await findPackBySetName(set.name);
	let packId: string;
	let created = false;
	let lease: StickerImportLease;
	if (existing) {
		packId = existing.id;
		const existingLease = await acquireTelegramStickerImportLease(packId, input.uploadedBy ?? null);
		if (!existingLease) return { ok: true, packId, created: false, alreadyImporting: true };
		lease = existingLease;
	} else {
		const [maxRow] = await db
			.select({ max: sql<number>`coalesce(max(${broadcastStickerPacks.sortOrder}), -1)` })
			.from(broadcastStickerPacks);
		const leaseOwner = newStickerLeaseOwner();
		try {
			const [createdPack] = await db
				.insert(broadcastStickerPacks)
				.values({
					title:
						requestedTitle ||
						Array.from(set.title || set.name)
							.slice(0, 120)
							.join(''),
					source: 'telegram',
					telegramSetName: set.name,
					telegramStickerType: validation.summary.stickerType,
					importState: 'importing',
					importTotal: validation.summary.count,
					importDone: 0,
					importLeaseOwner: leaseOwner,
					importLeaseExpiresAt: new Date(Date.now() + TELEGRAM_STICKER_IMPORT_LEASE_MS),
					importUploadedBy: input.uploadedBy ?? null,
					isActive: false,
					sortOrder: Number(maxRow?.max ?? -1) + 1
				})
				.returning({ id: broadcastStickerPacks.id });
			packId = createdPack.id;
			created = true;
			lease = { packId, leaseOwner, uploadedBy: input.uploadedBy ?? null };
		} catch (error) {
			if (!isUniqueViolation(error)) throw error;
			const raced = await findPackBySetName(set.name);
			if (!raced) throw error;
			packId = raced.id;
			const racedLease = await acquireTelegramStickerImportLease(packId, input.uploadedBy ?? null);
			if (!racedLease) return { ok: true, packId, created: false, alreadyImporting: true };
			lease = racedLease;
		}
	}

	queueTelegramStickerImport(packId, lease.leaseOwner, lease.uploadedBy);
	return { ok: true, packId, created, alreadyImporting: false };
}

export async function resumeTelegramStickerImport(
	packId: string,
	uploadedBy?: string | null
): Promise<ResumeTelegramStickerImportResult> {
	const [pack] = await db
		.select({ id: broadcastStickerPacks.id, source: broadcastStickerPacks.source })
		.from(broadcastStickerPacks)
		.where(eq(broadcastStickerPacks.id, packId))
		.limit(1);
	if (!pack) return { ok: false, error: 'Набор стикеров не найден.' };
	if (pack.source !== 'telegram') {
		return { ok: false, error: 'Этот набор не импортирован из Telegram.' };
	}
	const lease = await acquireTelegramStickerImportLease(packId, uploadedBy ?? null);
	if (!lease) return { ok: true, packId, queued: false };
	queueTelegramStickerImport(packId, lease.leaseOwner, lease.uploadedBy);
	return { ok: true, packId, queued: true };
}

function queueTelegramStickerImport(
	packId: string,
	leaseOwner: string,
	uploadedBy: string | null
): void {
	if (activeRuns.has(packId)) return;
	const tested = runTelegramStickerImport(packId, leaseOwner, uploadedBy).catch((error) => {
		log.error(
			'Telegram sticker import crashed',
			error instanceof Error ? error.message : String(error)
		);
	});
	const tracked = tested.finally(() => {
		activeRuns.delete(packId);
	});
	activeRuns.set(packId, tracked);
}

export function waitForTelegramStickerImport(packId: string): Promise<void> {
	return activeRuns.get(packId) ?? Promise.resolve();
}

/**
 * Resumes imports whose worker died (expired lease) or whose state was left
 * 'importing' by a previous process. Safe to call from several workers: the
 * DB lease decides who runs each pack.
 */
export async function resumeStaleTelegramStickerImports(
	options: { maxPacks?: number } = {}
): Promise<number> {
	const now = new Date();
	const limit = Math.max(1, Math.min(50, options.maxPacks ?? 5));
	const rows = await db
		.select({ id: broadcastStickerPacks.id })
		.from(broadcastStickerPacks)
		.where(
			and(
				eq(broadcastStickerPacks.source, 'telegram'),
				eq(broadcastStickerPacks.importState, 'importing'),
				or(
					isNull(broadcastStickerPacks.importLeaseExpiresAt),
					lte(broadcastStickerPacks.importLeaseExpiresAt, now)
				)
			)
		)
		.orderBy(asc(broadcastStickerPacks.createdAt))
		.limit(limit);
	let started = 0;
	for (const row of rows) {
		if (activeRuns.has(row.id)) continue;
		const lease = await acquireTelegramStickerImportLease(row.id, null);
		if (!lease) continue;
		queueTelegramStickerImport(row.id, lease.leaseOwner, lease.uploadedBy);
		started += 1;
	}
	return started;
}

export async function waitForAllTelegramStickerImports(): Promise<void> {
	while (activeRuns.size > 0) {
		await Promise.allSettled([...activeRuns.values()]);
	}
}

async function importStickerFile(
	packId: string,
	sticker: TelegramSticker,
	sortOrder: number,
	uploadedBy: string | null
): Promise<void> {
	const format = telegramStickerFormat(sticker);
	if (!format) throw new Error('Некорректный формат стикера.');
	const maxBytes = TELEGRAM_STICKER_MAX_BYTES[format];
	if (sticker.file_size != null && sticker.file_size > maxBytes) {
		throw new Error('Файл стикера превышает допустимый размер.');
	}
	const file = await withTelegramRetry(() => getFile(sticker.file_id));
	if (!file.file_path) throw new Error('Telegram не вернул путь к файлу стикера.');
	const buffer = await withTelegramRetry(() =>
		downloadTelegramFile(file.file_path ?? '', maxBytes)
	);
	const payload = validateTelegramStickerPayload(format, buffer);
	if (!payload.ok) throw new Error(payload.error);

	const uploaded = await uploadAndCatalogFile({
		buffer,
		type: format === 'webp' ? 'image' : format === 'tgs' ? 'document' : 'video',
		originalName: `telegram-${String(sortOrder + 1).padStart(3, '0')}.${format}`,
		folder: 'broadcasts',
		maxBytes,
		tags: ['telegram', 'sticker'],
		uploadedBy,
		...(format === 'webp'
			? { preserveImage: true, imageWidth: sticker.width, imageHeight: sticker.height }
			: {})
	});
	await db.insert(broadcastStickers).values({
		packId,
		mediaUrl: uploaded.url,
		mediaType: format,
		emoji: normalizeEmoji(sticker.emoji),
		isActive: true,
		sortOrder,
		telegramFileId: sticker.file_id,
		telegramFileUniqueId: sticker.file_unique_id,
		width: sticker.width,
		height: sticker.height,
		fileSize: buffer.length
	});
}

async function runTelegramStickerImport(
	packId: string,
	leaseOwner: string,
	uploadedBy: string | null
): Promise<void> {
	const [pack] = await db
		.select()
		.from(broadcastStickerPacks)
		.where(eq(broadcastStickerPacks.id, packId))
		.limit(1);
	if (!pack || pack.source !== 'telegram' || !pack.telegramSetName) return;
	if (pack.importLeaseOwner !== leaseOwner) return;
	let leaseLost = false;
	const heartbeat = setInterval(() => {
		void db
			.update(broadcastStickerPacks)
			.set({ importLeaseExpiresAt: new Date(Date.now() + TELEGRAM_STICKER_IMPORT_LEASE_MS) })
			.where(stickerLeaseWhere(packId, leaseOwner))
			.returning({ id: broadcastStickerPacks.id })
			.then((rows) => {
				if (rows.length === 0) leaseLost = true;
			})
			.catch((error) => log.warn('Sticker import lease heartbeat failed', error));
	}, STICKER_IMPORT_HEARTBEAT_MS);
	heartbeat.unref?.();

	try {
		const set = await withTelegramRetry(() => getStickerSet(pack.telegramSetName ?? ''));
		const validation = validateTelegramStickerSet(set);
		if (!validation.ok) throw new Error(validation.error);
		const summary = validation.summary;
		await db
			.update(broadcastStickerPacks)
			.set({
				telegramStickerType: summary.stickerType,
				importState: 'importing',
				importTotal: summary.count,
				importDone: 0,
				importError: null
			})
			.where(stickerLeaseWhere(packId, leaseOwner));

		const existingRows = await db
			.select()
			.from(broadcastStickers)
			.where(eq(broadcastStickers.packId, packId))
			.orderBy(asc(broadcastStickers.sortOrder));
		const rowsByUniqueId = new Map<string, (typeof existingRows)[number]>(
			existingRows
				.filter((row) => row.telegramFileUniqueId)
				.map((row) => [row.telegramFileUniqueId as string, row])
		);
		const stickersByUniqueId = new Map<string, TelegramSticker>(
			set.stickers.map((sticker) => [sticker.file_unique_id, sticker])
		);
		const plan = planTelegramStickerSync(
			existingRows.map((row) => ({
				id: row.id,
				fileUniqueId: row.telegramFileUniqueId,
				removed: Boolean(row.sourceRemovedAt)
			})),
			set.stickers.map((sticker) => sticker.file_unique_id)
		);

		let done = 0;
		const failures: string[] = [];
		for (let index = 0; index < plan.incomingUniqueIds.length; index += 1) {
			if (leaseLost) {
				log.warn('Sticker import stopped after losing its lease', packId);
				return;
			}
			const uniqueId = plan.incomingUniqueIds[index];
			const sticker = uniqueId ? stickersByUniqueId.get(uniqueId) : undefined;
			if (!sticker) continue;
			const existing = rowsByUniqueId.get(sticker.file_unique_id);
			try {
				if (existing) {
					const format = telegramStickerFormat(sticker);
					if (!format) throw new Error('Некорректный формат стикера.');
					await db
						.update(broadcastStickers)
						.set({
							telegramFileId: sticker.file_id,
							mediaType: format,
							width: sticker.width,
							height: sticker.height,
							fileSize: sticker.file_size ?? existing.fileSize,
							sortOrder: index,
							sourceRemovedAt: null,
							...(existing.emoji ? {} : { emoji: normalizeEmoji(sticker.emoji) })
						})
						.where(eq(broadcastStickers.id, existing.id));
				} else {
					await importStickerFile(packId, sticker, index, uploadedBy);
				}
				done += 1;
				await db
					.update(broadcastStickerPacks)
					.set({ importDone: done })
					.where(stickerLeaseWhere(packId, leaseOwner));
			} catch (error) {
				const message = friendlyTelegramError(error);
				failures.push(message);
				log.warn('Sticker import item failed', sticker.file_unique_id.slice(0, 8), message);
			}
		}

		if (failures.length > 0) {
			await db
				.update(broadcastStickerPacks)
				.set({
					importState: 'failed',
					importError:
						`Не удалось импортировать ${failures.length} из ${summary.count} стикеров: ${failures[0]}`.slice(
							0,
							500
						),
					importDone: done
				})
				.where(stickerLeaseWhere(packId, leaseOwner));
			return;
		}

		await db.transaction(async (tx) => {
			const [leaseRow] = await tx
				.select({ id: broadcastStickerPacks.id })
				.from(broadcastStickerPacks)
				.where(stickerLeaseWhere(packId, leaseOwner))
				.limit(1);
			if (!leaseRow) {
				leaseLost = true;
				return;
			}
			if (plan.missingIds.length > 0) {
				await tx
					.update(broadcastStickers)
					.set({ sourceRemovedAt: new Date() })
					.where(
						and(
							eq(broadcastStickers.packId, packId),
							inArray(broadcastStickers.id, plan.missingIds)
						)
					);
			}
			const [fresh] = await tx
				.select({
					coverStickerId: broadcastStickerPacks.coverStickerId,
					lastSyncedAt: broadcastStickerPacks.lastSyncedAt
				})
				.from(broadcastStickerPacks)
				.where(eq(broadcastStickerPacks.id, packId))
				.limit(1);
			let coverId = fresh?.coverStickerId ?? null;
			if (!coverId || plan.missingIds.includes(coverId)) {
				const firstUniqueId = plan.incomingUniqueIds[0];
				if (firstUniqueId) {
					const [firstSticker] = await tx
						.select({ id: broadcastStickers.id })
						.from(broadcastStickers)
						.where(
							and(
								eq(broadcastStickers.packId, packId),
								eq(broadcastStickers.telegramFileUniqueId, firstUniqueId)
							)
						)
						.limit(1);
					coverId = firstSticker?.id ?? coverId;
				}
			}
			const firstSuccessfulImport = fresh?.lastSyncedAt === null;
			await tx
				.update(broadcastStickerPacks)
				.set({
					importState: 'ready',
					importError: null,
					importTotal: summary.count,
					importDone: done,
					lastSyncedAt: new Date(),
					telegramStickerType: summary.stickerType,
					...(firstSuccessfulImport ? { isActive: true } : {}),
					...(coverId !== fresh?.coverStickerId ? { coverStickerId: coverId } : {})
				})
				.where(stickerLeaseWhere(packId, leaseOwner));
		});
	} catch (error) {
		const message = friendlyTelegramError(error);
		log.warn('Telegram sticker import failed', message);
		if (!leaseLost) {
			await db
				.update(broadcastStickerPacks)
				.set({ importState: 'failed', importError: message })
				.where(stickerLeaseWhere(packId, leaseOwner));
		}
	} finally {
		clearInterval(heartbeat);
		await db
			.update(broadcastStickerPacks)
			.set({ importLeaseOwner: null, importLeaseExpiresAt: null })
			.where(stickerLeaseWhere(packId, leaseOwner))
			.catch((error) => log.warn('Failed to release sticker import lease', error));
	}
}
