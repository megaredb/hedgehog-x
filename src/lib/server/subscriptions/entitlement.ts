import { and, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { db } from '$lib/server/db';
import {
	donationLedger,
	subscriptionEvents,
	subscriptionSources,
	subscriptions
} from '$lib/server/db/schema';
import { session } from '$lib/server/db/auth.schema';
import {
	computeManualExpiry,
	daysFromAmount,
	MAX_MANUAL_AMOUNT_RUB,
	MAX_MANUAL_DAYS,
	summarizeSubscription,
	type SubscriptionRecord,
	type SubscriptionSourceRecord,
	type SubscriptionSummary
} from '$lib/entities/subscription/domain';
import { dismissNoticesForUser } from '$lib/server/subscriptions/pricing';
import { donationLedgerValues } from '$lib/server/subscriptions/ledger';

export class SubscriptionError extends Error {}

export interface ManualGrantInput {
	userId: string;
	adminUserId: string | null;
	days?: number | null;
	amountRub?: number | null;
	lifetime?: boolean;
	note?: string | null;
	idempotencyKey?: string | null;
	pricePerDay: number;
	now?: Date;
}

/** Column projection shared by single and batch subscription reads. */
const subscriptionRecordFields = {
	manualExpiresAt: subscriptions.manualExpiresAt,
	isLifetime: subscriptions.isLifetime,
	revokedAt: subscriptions.revokedAt,
	revokedRemainingMs: subscriptions.revokedRemainingMs,
	blockedAt: subscriptions.blockedAt,
	blockedReason: subscriptions.blockedReason,
	blockedRemainingMs: subscriptions.blockedRemainingMs
} as const;

const subscriptionSourceFields = {
	provider: subscriptionSources.provider,
	externalId: subscriptionSources.externalId,
	active: subscriptionSources.active,
	checkedAt: subscriptionSources.checkedAt,
	lastError: subscriptionSources.lastError
} as const;

/** Single source of the subscription record shape; batch rows also carry `userId`. */
function toSubscriptionRecord(row: SubscriptionRecord): SubscriptionRecord {
	return {
		manualExpiresAt: row.manualExpiresAt,
		isLifetime: row.isLifetime,
		revokedAt: row.revokedAt,
		revokedRemainingMs: row.revokedRemainingMs,
		blockedAt: row.blockedAt,
		blockedReason: row.blockedReason,
		blockedRemainingMs: row.blockedRemainingMs
	};
}

function toSubscriptionSourceRecord(row: SubscriptionSourceRecord): SubscriptionSourceRecord {
	return {
		provider: row.provider,
		externalId: row.externalId,
		active: row.active,
		checkedAt: row.checkedAt,
		lastError: row.lastError
	};
}

export async function getSubscriptionRecord(userId: string): Promise<SubscriptionRecord | null> {
	const [row] = await db
		.select(subscriptionRecordFields)
		.from(subscriptions)
		.where(eq(subscriptions.userId, userId))
		.limit(1);
	return row ? toSubscriptionRecord(row) : null;
}

/**
 * True when the user has ever had a subscription: a subscription record, a linked
 * Telegram/Discord source, or source activation history. `broadcastCreateAll` must only
 * be a fallback for users with no subscription history at all.
 */
export async function hasSubscriptionHistory(userId: string): Promise<boolean> {
	const [record, source, sourceEvent] = await Promise.all([
		db
			.select({ userId: subscriptions.userId })
			.from(subscriptions)
			.where(eq(subscriptions.userId, userId))
			.limit(1),
		db
			.select({ userId: subscriptionSources.userId })
			.from(subscriptionSources)
			.where(eq(subscriptionSources.userId, userId))
			.limit(1),
		db
			.select({ id: subscriptionEvents.id })
			.from(subscriptionEvents)
			.where(
				and(
					eq(subscriptionEvents.userId, userId),
					inArray(subscriptionEvents.type, ['source_activate', 'source_deactivate'])
				)
			)
			.limit(1)
	]);
	return record.length > 0 || source.length > 0 || sourceEvent.length > 0;
}

export async function getSubscriptionSources(userId: string): Promise<SubscriptionSourceRecord[]> {
	const rows = await db
		.select(subscriptionSourceFields)
		.from(subscriptionSources)
		.where(eq(subscriptionSources.userId, userId));
	return rows.map(toSubscriptionSourceRecord);
}

export async function getLastSubscriptionExpiry(userId: string): Promise<Date | null> {
	const [row] = await db
		.select({ afterExpiresAt: subscriptionEvents.afterExpiresAt })
		.from(subscriptionEvents)
		.where(and(eq(subscriptionEvents.userId, userId), isNotNull(subscriptionEvents.afterExpiresAt)))
		.orderBy(desc(subscriptionEvents.createdAt))
		.limit(1);
	return row?.afterExpiresAt ?? null;
}

export async function getSubscriptionSummary(
	userId: string,
	now = new Date()
): Promise<SubscriptionSummary> {
	const [record, sources] = await Promise.all([
		getSubscriptionRecord(userId),
		getSubscriptionSources(userId)
	]);
	return summarizeSubscription({ subscription: record, sources, now });
}

export async function getSubscriptionSummaries(
	userIds: string[],
	now = new Date()
): Promise<Map<string, SubscriptionSummary>> {
	const ids = Array.from(new Set(userIds.filter(Boolean)));
	const result = new Map<string, SubscriptionSummary>();
	if (ids.length === 0) return result;

	const [subscriptionRows, sourceRows] = await Promise.all([
		db
			.select({
				userId: subscriptions.userId,
				...subscriptionRecordFields
			})
			.from(subscriptions)
			.where(inArray(subscriptions.userId, ids)),
		db
			.select({
				userId: subscriptionSources.userId,
				...subscriptionSourceFields
			})
			.from(subscriptionSources)
			.where(inArray(subscriptionSources.userId, ids))
	]);

	const subscriptionByUser = new Map(
		subscriptionRows.map((row) => [row.userId, toSubscriptionRecord(row)] as const)
	);
	const sourcesByUser = new Map<string, SubscriptionSourceRecord[]>();
	for (const row of sourceRows) {
		const list = sourcesByUser.get(row.userId) ?? [];
		list.push(toSubscriptionSourceRecord(row));
		sourcesByUser.set(row.userId, list);
	}

	for (const id of ids) {
		result.set(
			id,
			summarizeSubscription({
				subscription: subscriptionByUser.get(id) ?? null,
				sources: sourcesByUser.get(id) ?? [],
				now
			})
		);
	}
	return result;
}

function normalizeDays(input: ManualGrantInput, pricePerDay: number): number {
	if (input.lifetime) return 0;
	if (input.days != null) {
		const days = Math.floor(Number(input.days));
		if (!Number.isFinite(days) || days < 1 || days > MAX_MANUAL_DAYS) {
			throw new SubscriptionError(`Количество дней должно быть от 1 до ${MAX_MANUAL_DAYS}`);
		}
		return days;
	}
	if (input.amountRub != null) {
		const amount = Math.floor(Number(input.amountRub));
		if (!Number.isFinite(amount) || amount < pricePerDay || amount > MAX_MANUAL_AMOUNT_RUB) {
			throw new SubscriptionError(
				`Сумма должна быть от ${pricePerDay} до ${MAX_MANUAL_AMOUNT_RUB.toLocaleString('ru-RU')} ₽`
			);
		}
		const days = daysFromAmount(amount, pricePerDay);
		if (days < 1) throw new SubscriptionError('Сумма меньше стоимости одного дня');
		return Math.min(days, MAX_MANUAL_DAYS);
	}
	throw new SubscriptionError('Укажите дни, сумму или бессрочную подписку');
}

const MAX_IDEMPOTENCY_KEY_LENGTH = 128;

export function normalizeGrantIdempotencyKey(raw: string | null | undefined): string | null {
	const trimmed = raw?.trim();
	if (!trimmed) return null;
	if (trimmed.length <= MAX_IDEMPOTENCY_KEY_LENGTH) return trimmed;
	return `sha256:${createHash('sha256').update(trimmed).digest('hex')}`;
}

/** Ledger keys stay globally unique while the client key is scoped to one user's grant. */
function manualGrantLedgerKey(userId: string, idempotencyKey: string): string {
	return `manual-grant:${createHash('sha256').update(`${userId}\u0000${idempotencyKey}`).digest('hex')}`;
}

export async function grantManual(input: ManualGrantInput) {
	const now = input.now ?? new Date();
	const price = Math.max(1, Math.floor(input.pricePerDay));
	const days = normalizeDays(input, price);
	let amountRub: number | null = null;
	if (input.amountRub != null) {
		const rawAmount = Number(input.amountRub);
		if (!Number.isFinite(rawAmount) || Math.floor(rawAmount) <= 0) {
			throw new SubscriptionError('Сумма доната должна быть положительным числом');
		}
		amountRub = Math.min(Math.floor(rawAmount), MAX_MANUAL_AMOUNT_RUB);
	}
	const idempotencyKey = normalizeGrantIdempotencyKey(input.idempotencyKey);

	const result = await db.transaction(async (tx) => {
		await tx.insert(subscriptions).values({ userId: input.userId }).onConflictDoNothing();
		const [current] = await tx
			.select()
			.from(subscriptions)
			.where(eq(subscriptions.userId, input.userId))
			.for('update');
		if (!current) throw new SubscriptionError('Не удалось создать запись подписки');

		if (idempotencyKey) {
			const [existingGrant] = await tx
				.select({
					days: subscriptionEvents.days,
					amountRub: subscriptionEvents.amountRub,
					afterExpiresAt: subscriptionEvents.afterExpiresAt,
					afterLifetime: subscriptionEvents.afterLifetime
				})
				.from(subscriptionEvents)
				.where(
					and(
						eq(subscriptionEvents.userId, input.userId),
						eq(subscriptionEvents.type, 'grant'),
						eq(subscriptionEvents.idempotencyKey, idempotencyKey)
					)
				)
				.limit(1);
			if (existingGrant) {
				return {
					days: existingGrant.days,
					amountRub: existingGrant.amountRub,
					expiresAt: existingGrant.afterExpiresAt,
					isLifetime: existingGrant.afterLifetime ?? false,
					replayed: true
				};
			}
		}

		const beforeExpiresAt = current.manualExpiresAt;
		const beforeLifetime = current.isLifetime;
		if (current.revokedAt) {
			throw new SubscriptionError('Подписка отозвана. Сначала восстановите её');
		}
		if (current.isLifetime && !input.lifetime) {
			throw new SubscriptionError('У пользователя уже бессрочная подписка');
		}

		const MAX_MANUAL_MS = MAX_MANUAL_DAYS * 86_400_000;
		let manualExpiresAt: Date | null = null;
		let isLifetime = false;
		let bookedDays: number | null = null;
		let blockedRemainingMs = current.blockedRemainingMs;

		if (input.lifetime) {
			isLifetime = true;
			if (current.blockedAt != null) blockedRemainingMs = null;
		} else if (current.blockedAt != null) {
			blockedRemainingMs = Math.min(
				(current.blockedRemainingMs ?? 0) + days * 86_400_000,
				MAX_MANUAL_MS
			);
			manualExpiresAt = null;
			bookedDays = days;
		} else {
			const expiresAt = computeManualExpiry(current.manualExpiresAt, days, now);
			manualExpiresAt = expiresAt;
			bookedDays = days;
			if (manualExpiresAt.getTime() > new Date('9999-12-31T00:00:00Z').getTime()) {
				throw new SubscriptionError('Дата окончания слишком далеко');
			}
		}

		await tx
			.update(subscriptions)
			.set({
				manualExpiresAt,
				isLifetime,
				blockedRemainingMs,
				updatedBy: input.adminUserId
			})
			.where(eq(subscriptions.userId, input.userId));

		const eventId = crypto.randomUUID();
		await tx.insert(subscriptionEvents).values({
			id: eventId,
			userId: input.userId,
			type: 'grant',
			source: 'manual',
			idempotencyKey,
			days: bookedDays,
			amountRub,
			pricePerDay: amountRub != null ? price : null,
			beforeExpiresAt,
			afterExpiresAt: manualExpiresAt,
			beforeLifetime,
			afterLifetime: isLifetime,
			adminUserId: input.adminUserId,
			note: input.note?.trim().slice(0, 500) || null
		});
		if (amountRub != null && amountRub > 0) {
			await tx.insert(donationLedger).values(
				donationLedgerValues({
					userId: input.userId,
					amountRub,
					pricePerDay: price,
					createdAt: now,
					source: 'manual',
					note: input.note,
					idempotencyKey: idempotencyKey
						? manualGrantLedgerKey(input.userId, idempotencyKey)
						: `grant:${eventId}`
				})
			);
		}

		return {
			days: bookedDays,
			amountRub,
			expiresAt: manualExpiresAt,
			isLifetime,
			replayed: false
		};
	});

	// A renewal closes the price-change notice until the next price change.
	await dismissNoticesForUser(input.userId, 'renewal', now);
	return result;
}

export async function revokeManual(
	userId: string,
	adminUserId: string,
	note?: string | null,
	now = new Date()
) {
	return db.transaction(async (tx) => {
		await tx.insert(subscriptions).values({ userId }).onConflictDoNothing();
		const [current] = await tx
			.select()
			.from(subscriptions)
			.where(eq(subscriptions.userId, userId))
			.for('update');
		if (!current || current.revokedAt) return false;

		const remainingMs = current.isLifetime
			? null
			: current.blockedAt && current.blockedRemainingMs != null
				? current.blockedRemainingMs
				: current.manualExpiresAt && current.manualExpiresAt.getTime() > now.getTime()
					? current.manualExpiresAt.getTime() - now.getTime()
					: 0;

		await tx
			.update(subscriptions)
			.set({
				manualExpiresAt: null,
				blockedRemainingMs: current.blockedAt ? null : current.blockedRemainingMs,
				revokedAt: now,
				revokedRemainingMs: remainingMs,
				updatedBy: adminUserId
			})
			.where(eq(subscriptions.userId, userId));
		await tx.insert(subscriptionEvents).values({
			userId,
			type: 'revoke',
			source: 'manual',
			beforeExpiresAt: current.manualExpiresAt,
			afterExpiresAt: null,
			beforeLifetime: current.isLifetime,
			afterLifetime: current.isLifetime,
			adminUserId,
			note: note?.trim().slice(0, 500) || null
		});
		return true;
	});
}

export async function restoreSubscription(
	userId: string,
	adminUserId: string,
	note?: string | null,
	now = new Date()
) {
	return db.transaction(async (tx) => {
		const [current] = await tx
			.select()
			.from(subscriptions)
			.where(eq(subscriptions.userId, userId))
			.for('update');
		if (!current?.revokedAt) return false;

		const remainingMs = current.revokedRemainingMs ?? 0;
		const isBlocked = current.blockedAt != null;
		const manualExpiresAt =
			isBlocked || current.isLifetime || remainingMs <= 0
				? null
				: new Date(now.getTime() + remainingMs);
		const blockedRemainingMs = isBlocked
			? current.isLifetime
				? null
				: remainingMs
			: current.blockedRemainingMs;

		await tx
			.update(subscriptions)
			.set({
				manualExpiresAt,
				blockedRemainingMs,
				revokedAt: null,
				revokedRemainingMs: null,
				updatedBy: adminUserId
			})
			.where(eq(subscriptions.userId, userId));
		await tx.insert(subscriptionEvents).values({
			userId,
			type: 'restore',
			source: 'manual',
			beforeExpiresAt: current.manualExpiresAt,
			afterExpiresAt: manualExpiresAt,
			beforeLifetime: current.isLifetime,
			afterLifetime: current.isLifetime,
			adminUserId,
			note: note?.trim().slice(0, 500) || null
		});
		return true;
	});
}

export async function setManualExpiry(
	userId: string,
	expiresAt: Date | null,
	adminUserId: string,
	note?: string | null
) {
	return db.transaction(async (tx) => {
		await tx.insert(subscriptions).values({ userId }).onConflictDoNothing();
		const [current] = await tx
			.select()
			.from(subscriptions)
			.where(eq(subscriptions.userId, userId))
			.for('update');
		if (!current) return;
		await tx
			.update(subscriptions)
			.set({
				manualExpiresAt: expiresAt,
				isLifetime: false,
				revokedAt: null,
				revokedRemainingMs: null,
				updatedBy: adminUserId
			})
			.where(eq(subscriptions.userId, userId));
		await tx.insert(subscriptionEvents).values({
			userId,
			type: 'set_expiry',
			source: 'manual',
			beforeExpiresAt: current.manualExpiresAt,
			afterExpiresAt: expiresAt,
			beforeLifetime: current.isLifetime,
			afterLifetime: false,
			adminUserId,
			note: note?.trim().slice(0, 500) || null
		});
	});
}

export async function adjustManualDays(input: {
	userId: string;
	deltaDays: number;
	adminUserId: string;
	note?: string | null;
	now?: Date;
}) {
	const now = input.now ?? new Date();
	const delta = Math.trunc(Number(input.deltaDays));
	if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > MAX_MANUAL_DAYS) {
		throw new SubscriptionError(
			`Изменение дней должно быть ненулевым числом от -${MAX_MANUAL_DAYS} до +${MAX_MANUAL_DAYS}`
		);
	}

	return db.transaction(async (tx) => {
		await tx.insert(subscriptions).values({ userId: input.userId }).onConflictDoNothing();
		const [current] = await tx
			.select()
			.from(subscriptions)
			.where(eq(subscriptions.userId, input.userId))
			.for('update');
		if (!current) throw new SubscriptionError('Не удалось загрузить запись подписки');
		if (current.isLifetime) {
			throw new SubscriptionError(
				'У пользователя бессрочная подписка — для изменения задайте точную дату окончания или сбросьте её'
			);
		}

		const deltaMs = delta * 86_400_000;
		const MAX_MANUAL_MS = MAX_MANUAL_DAYS * 86_400_000;
		let manualExpiresAt = current.manualExpiresAt;
		let blockedRemainingMs = current.blockedRemainingMs;
		let revokedRemainingMs = current.revokedRemainingMs;

		if (current.revokedAt) {
			const nextRemaining = Math.max(
				0,
				Math.min(MAX_MANUAL_MS, (current.revokedRemainingMs ?? 0) + deltaMs)
			);
			revokedRemainingMs = nextRemaining;
		} else if (current.blockedAt) {
			const nextRemaining = Math.max(
				0,
				Math.min(MAX_MANUAL_MS, (current.blockedRemainingMs ?? 0) + deltaMs)
			);
			blockedRemainingMs = nextRemaining;
		} else {
			const baseMs =
				current.manualExpiresAt && current.manualExpiresAt.getTime() > now.getTime()
					? current.manualExpiresAt.getTime()
					: now.getTime();
			const targetMs = baseMs + deltaMs;
			if (targetMs <= now.getTime()) {
				manualExpiresAt = null;
			} else {
				const maxDateMs = new Date('9999-12-31T00:00:00Z').getTime();
				manualExpiresAt = new Date(Math.min(targetMs, maxDateMs));
			}
		}

		await tx
			.update(subscriptions)
			.set({
				manualExpiresAt,
				blockedRemainingMs,
				revokedRemainingMs,
				updatedBy: input.adminUserId
			})
			.where(eq(subscriptions.userId, input.userId));

		await tx.insert(subscriptionEvents).values({
			userId: input.userId,
			type: 'adjust',
			source: 'manual',
			days: delta,
			beforeExpiresAt: current.manualExpiresAt,
			afterExpiresAt: manualExpiresAt,
			beforeLifetime: current.isLifetime,
			afterLifetime: current.isLifetime,
			adminUserId: input.adminUserId,
			note: input.note?.trim().slice(0, 500) || null
		});

		return { expiresAt: manualExpiresAt, deltaDays: delta };
	});
}

export async function adjustUserDonations(input: {
	userId: string;
	deltaRub: number;
	adminUserId: string;
	note?: string | null;
	now?: Date;
}) {
	const now = input.now ?? new Date();
	const delta = Math.trunc(Number(input.deltaRub));
	if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > MAX_MANUAL_AMOUNT_RUB) {
		throw new SubscriptionError(
			`Корректировка суммы должна быть от -${MAX_MANUAL_AMOUNT_RUB.toLocaleString('ru-RU')} до +${MAX_MANUAL_AMOUNT_RUB.toLocaleString('ru-RU')} ₽ (не 0)`
		);
	}

	return db.transaction(async (tx) => {
		const eventId = crypto.randomUUID();
		const cleanNote = input.note?.trim().slice(0, 500) || null;

		if (delta > 0) {
			await tx.insert(donationLedger).values(
				donationLedgerValues({
					userId: input.userId,
					amountRub: delta,
					pricePerDay: null,
					createdAt: now,
					source: 'manual',
					note: cleanNote ?? 'Корректировка администратором',
					idempotencyKey: `adjust:${eventId}`
				})
			);
		} else {
			const rows = await tx
				.select({ id: donationLedger.id, amountRub: donationLedger.amountRub })
				.from(donationLedger)
				.where(eq(donationLedger.userId, input.userId))
				.orderBy(desc(donationLedger.createdAt))
				.for('update');
			const totalAvailable = rows.reduce((sum, row) => sum + Number(row.amountRub || 0), 0);
			const toSubtract = Math.abs(delta);
			if (toSubtract > totalAvailable) {
				throw new SubscriptionError(
					`Нельзя списать ${toSubtract.toLocaleString('ru-RU')} ₽: у пользователя учтено всего ${totalAvailable.toLocaleString('ru-RU')} ₽`
				);
			}

			let remaining = toSubtract;
			for (const row of rows) {
				if (remaining <= 0) break;
				const currentAmount = Number(row.amountRub || 0);
				if (currentAmount > remaining) {
					await tx
						.update(donationLedger)
						.set({ amountRub: currentAmount - remaining })
						.where(eq(donationLedger.id, row.id));
					remaining = 0;
				} else {
					await tx.delete(donationLedger).where(eq(donationLedger.id, row.id));
					remaining -= currentAmount;
				}
			}
		}

		await tx.insert(subscriptionEvents).values({
			id: eventId,
			userId: input.userId,
			type: 'donation_adjust',
			source: 'manual',
			amountRub: delta,
			adminUserId: input.adminUserId,
			note: cleanNote
		});

		return { deltaRub: delta };
	});
}

export async function deleteUserDonation(input: {
	donationId: string;
	userId: string;
	adminUserId: string;
	note?: string | null;
}) {
	return db.transaction(async (tx) => {
		const [row] = await tx
			.select({
				id: donationLedger.id,
				amountRub: donationLedger.amountRub,
				source: donationLedger.source
			})
			.from(donationLedger)
			.where(and(eq(donationLedger.id, input.donationId), eq(donationLedger.userId, input.userId)))
			.for('update');
		if (!row) throw new SubscriptionError('Запись доната не найдена');

		await tx.delete(donationLedger).where(eq(donationLedger.id, row.id));
		await tx.insert(subscriptionEvents).values({
			userId: input.userId,
			type: 'donation_adjust',
			source: 'manual',
			amountRub: -Number(row.amountRub || 0),
			adminUserId: input.adminUserId,
			note: input.note?.trim().slice(0, 500) || `Отмена доната (${row.source})`
		});
		return { removedRub: Number(row.amountRub || 0) };
	});
}

export async function listUserDonations(userId: string, limit = 20) {
	return db
		.select({
			id: donationLedger.id,
			amountRub: donationLedger.amountRub,
			source: donationLedger.source,
			note: donationLedger.note,
			createdAt: donationLedger.createdAt
		})
		.from(donationLedger)
		.where(eq(donationLedger.userId, userId))
		.orderBy(desc(donationLedger.createdAt))
		.limit(limit);
}

export async function setBlocked(
	userId: string,
	blocked: boolean,
	adminUserId: string,
	reason?: string | null,
	now = new Date()
) {
	return db.transaction(async (tx) => {
		await tx.insert(subscriptions).values({ userId }).onConflictDoNothing();
		const [current] = await tx
			.select()
			.from(subscriptions)
			.where(eq(subscriptions.userId, userId))
			.for('update');
		if (!current) return;

		let manualExpiresAt = current.manualExpiresAt;
		let blockedRemainingMs = current.blockedRemainingMs;

		if (blocked) {
			if (!current.blockedAt) {
				blockedRemainingMs = current.isLifetime
					? null
					: current.manualExpiresAt && current.manualExpiresAt.getTime() > now.getTime()
						? current.manualExpiresAt.getTime() - now.getTime()
						: 0;
			}
			if (!current.revokedAt) manualExpiresAt = null;
		} else if (current.blockedAt) {
			manualExpiresAt =
				!current.isLifetime && (current.blockedRemainingMs ?? 0) > 0
					? new Date(now.getTime() + (current.blockedRemainingMs ?? 0))
					: null;
			blockedRemainingMs = null;
		}

		const blockedAt = blocked ? (current.blockedAt ?? now) : null;
		const blockedReason = blocked ? reason?.trim().slice(0, 500) || null : null;
		await tx
			.update(subscriptions)
			.set({
				manualExpiresAt,
				blockedAt,
				blockedReason,
				blockedRemainingMs,
				updatedBy: adminUserId
			})
			.where(eq(subscriptions.userId, userId));
		await tx.insert(subscriptionEvents).values({
			userId,
			type: blocked ? 'block' : 'unblock',
			source: 'manual',
			beforeExpiresAt: current.manualExpiresAt,
			afterExpiresAt: manualExpiresAt,
			beforeLifetime: current.isLifetime,
			afterLifetime: current.isLifetime,
			adminUserId,
			note: blockedReason
		});

		if (blocked) {
			await tx.delete(session).where(eq(session.userId, userId));
		}
	});
}

export interface SourceStateInput {
	userId: string;
	provider: 'telegram' | 'discord';
	externalId: string;
	active: boolean;
	checkedAt?: Date;
	lastError?: string | null;
	metadata?: string | null;
	note?: string | null;
}

/** Update cached source state; an audit event is written only on transition. */
export async function recordSourceState(input: SourceStateInput): Promise<{ changed: boolean }> {
	const checkedAt = input.checkedAt ?? new Date();
	return db.transaction(async (tx) => {
		const inserted = await tx
			.insert(subscriptionSources)
			.values({
				userId: input.userId,
				provider: input.provider,
				externalId: input.externalId,
				active: input.active,
				checkedAt,
				lastError: input.lastError ?? null,
				metadata: input.metadata ?? null
			})
			.onConflictDoNothing()
			.returning({ userId: subscriptionSources.userId });
		const [current] = await tx
			.select()
			.from(subscriptionSources)
			.where(
				and(
					eq(subscriptionSources.userId, input.userId),
					eq(subscriptionSources.provider, input.provider)
				)
			)
			.for('update');
		if (!current) return { changed: false };
		const wasInserted = inserted.length > 0;
		const changed = wasInserted
			? input.active
			: current.active !== input.active || current.externalId !== input.externalId;
		await tx
			.update(subscriptionSources)
			.set({
				externalId: input.externalId,
				active: input.active,
				checkedAt,
				lastError: input.lastError ?? null,
				metadata: input.metadata ?? null
			})
			.where(
				and(
					eq(subscriptionSources.userId, input.userId),
					eq(subscriptionSources.provider, input.provider)
				)
			);
		if (changed) {
			await tx.insert(subscriptionEvents).values({
				userId: input.userId,
				type: input.active ? 'source_activate' : 'source_deactivate',
				source: input.provider,
				provider: input.provider,
				externalId: input.externalId,
				afterExpiresAt: null,
				afterLifetime: false,
				note: input.note?.trim().slice(0, 500) || null
			});
		}
		return { changed };
	});
}

export async function listSubscriptionEvents(userId: string, limit = 20) {
	return db
		.select({
			id: subscriptionEvents.id,
			type: subscriptionEvents.type,
			source: subscriptionEvents.source,
			days: subscriptionEvents.days,
			amountRub: subscriptionEvents.amountRub,
			pricePerDay: subscriptionEvents.pricePerDay,
			beforeExpiresAt: subscriptionEvents.beforeExpiresAt,
			afterExpiresAt: subscriptionEvents.afterExpiresAt,
			beforeLifetime: subscriptionEvents.beforeLifetime,
			afterLifetime: subscriptionEvents.afterLifetime,
			provider: subscriptionEvents.provider,
			externalId: subscriptionEvents.externalId,
			note: subscriptionEvents.note,
			createdAt: subscriptionEvents.createdAt
		})
		.from(subscriptionEvents)
		.where(eq(subscriptionEvents.userId, userId))
		.orderBy(desc(subscriptionEvents.createdAt))
		.limit(Math.min(Math.max(limit, 1), 100));
}

export async function countSubscriptionStates(userIds: string[], now = new Date()) {
	const summaries = await getSubscriptionSummaries(userIds, now);
	let active = 0;
	let boosty = 0;
	let expiring = 0;
	let lifetime = 0;
	let blocked = 0;
	for (const summary of summaries.values()) {
		if (summary.active) active += 1;
		if (summary.boostyActive) boosty += 1;
		if (summary.daysLeft != null && summary.daysLeft > 0 && summary.daysLeft <= 7) expiring += 1;
		if (summary.isLifetime) lifetime += 1;
		if (summary.blocked) blocked += 1;
	}
	return { active, boosty, expiring, lifetime, blocked };
}

export async function touchSourceCheck(params: {
	userId: string;
	provider: 'telegram' | 'discord';
	externalId: string;
	lastError: string | null;
	checkedAt?: Date;
}): Promise<void> {
	await db
		.update(subscriptionSources)
		.set({
			checkedAt: params.checkedAt ?? new Date(),
			lastError: params.lastError
		})
		.where(
			and(
				eq(subscriptionSources.userId, params.userId),
				eq(subscriptionSources.provider, params.provider),
				eq(subscriptionSources.externalId, params.externalId)
			)
		);
}

export const subscriptionSql = { sql };
