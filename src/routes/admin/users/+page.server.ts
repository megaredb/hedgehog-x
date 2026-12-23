import { db } from '$lib/server/db';
import {
	sitePages,
	subscriptions,
	subscriptionSources,
	translators,
	user
} from '$lib/server/db/schema';
import { account } from '$lib/server/db/auth.schema';
import {
	and,
	asc,
	count,
	desc,
	eq,
	exists,
	gt,
	ilike,
	inArray,
	isNotNull,
	isNull,
	lte,
	or,
	sql,
	type SQL
} from 'drizzle-orm';
import { requireFullAdmin } from '$lib/server/admin';
import { clampPage } from '$lib/utils/pagination';
import { fail, type Actions } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import {
	adjustManualDays,
	adjustUserDonations,
	deleteUserDonation,
	grantManual,
	getSubscriptionSummaries,
	getSubscriptionSummary,
	listSubscriptionEvents,
	listUserDonations,
	restoreSubscription,
	revokeManual,
	setBlocked,
	setManualExpiry,
	SubscriptionError
} from '$lib/server/subscriptions/entitlement';
import { checkAllSubscriptionSources } from '$lib/server/subscriptions/sources';
import { publicSubscriptionConfig } from '$lib/server/subscriptions/config';
import {
	getSubscriptionPricePerDay,
	setSubscriptionPrice,
	PriceChangeError
} from '$lib/server/subscriptions/pricing';
import { getDonationSummaries } from '$lib/server/subscriptions/reports';
import {
	AUTO_GRANT_MAX_DAYS,
	AUTO_GRANT_MIN_DAYS,
	getNewUserGrantSettings,
	saveNewUserGrantSettings
} from '$lib/server/subscriptions/new-user';
import { loadSitePage, loadTranslators, setDeveloperAccount } from '$lib/server/site-content';
import { pluralDays } from '$lib/subscriptions/domain';
import { normalizeTimecodeAccess } from '$lib/moments/access';
import { getPresenceSummary, getRegisteredPresence } from '$lib/server/presence';
import { sendSystemNotificationToUser } from '$lib/server/notifications';
import {
	captureDonorRankSnapshot,
	notifyDonorRankChanges
} from '$lib/server/donor-rank-notifications';

const ROLES = ['admin', 'author', 'user'] as const;
const SORTS = ['newest', 'oldest', 'name', 'role'] as const;
const SUBSCRIPTION_FILTERS = ['all', 'active', 'expiring', 'lifetime', 'none', 'blocked'] as const;
const ALLOWED_PAGE_SIZES = [25, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 50;

function parseUserId(value: FormDataEntryValue | null): string {
	return String(value ?? '').trim();
}

async function assertUserExists(userId: string): Promise<boolean> {
	if (!userId) return false;
	const [row] = await db.select({ id: user.id }).from(user).where(eq(user.id, userId)).limit(1);
	return Boolean(row);
}

interface AccountIdentity {
	providerId: string;
	accountId: string;
}

interface UserIdentity {
	telegramId: string | null;
	discordId: string | null;
	identityId: string;
	providers: string[];
}

function buildIdentity(userId: string, accounts: AccountIdentity[]): UserIdentity {
	const telegram = accounts.find(
		(account) => account.providerId === 'telegram-oidc' || account.providerId === 'telegram'
	);
	const discord = accounts.find((account) => account.providerId === 'discord');
	return {
		telegramId: telegram?.accountId ?? null,
		discordId: discord?.accountId ?? null,
		identityId: telegram?.accountId ?? discord?.accountId ?? userId,
		providers: Array.from(new Set(accounts.map((account) => account.providerId)))
	};
}

export const load: PageServerLoad = async ({ locals, url }) => {
	requireFullAdmin(locals);

	const onlineOnly = url.searchParams.get('online') === '1';
	const onlineSummary = getPresenceSummary();
	const onlineUsers = getRegisteredPresence();
	const onlineUserIds = Object.keys(onlineUsers);

	const q = (url.searchParams.get('q') ?? '').trim();
	const requestedRole = url.searchParams.get('role') ?? 'all';
	const requestedProvider = url.searchParams.get('provider') ?? 'all';
	const requestedSort = url.searchParams.get('sort') ?? 'newest';
	const requestedSubscription = url.searchParams.get('subscription') ?? 'all';
	const requestedPageSize = Number(url.searchParams.get('pageSize') ?? DEFAULT_PAGE_SIZE);
	const pageSize = ALLOWED_PAGE_SIZES.includes(
		requestedPageSize as (typeof ALLOWED_PAGE_SIZES)[number]
	)
		? requestedPageSize
		: DEFAULT_PAGE_SIZE;
	const role = ROLES.includes(requestedRole as (typeof ROLES)[number]) ? requestedRole : 'all';
	const sort = SORTS.includes(requestedSort as (typeof SORTS)[number]) ? requestedSort : 'newest';
	const subscriptionFilter = SUBSCRIPTION_FILTERS.includes(
		requestedSubscription as (typeof SUBSCRIPTION_FILTERS)[number]
	)
		? requestedSubscription
		: 'all';

	const providerRows = await db
		.select({ providerId: account.providerId })
		.from(account)
		.groupBy(account.providerId);
	const providers = Array.from(new Set(providerRows.map((row) => row.providerId))).sort();
	const provider = providers.includes(requestedProvider) ? requestedProvider : 'all';

	const baseConditions: SQL[] = [];
	if (q) {
		const pattern = '%' + q + '%';
		baseConditions.push(
			or(
				ilike(user.name, pattern),
				ilike(user.id, pattern),
				ilike(user.telegramOidcUsername, pattern),
				ilike(user.discordUsername, pattern),
				exists(
					db
						.select({ one: sql`1` })
						.from(account)
						.where(and(eq(account.userId, user.id), ilike(account.accountId, pattern)))
				)
			)!
		);
	}
	if (role !== 'all') baseConditions.push(eq(user.role, role));
	if (provider !== 'all') {
		baseConditions.push(
			exists(
				db
					.select({ one: sql`1` })
					.from(account)
					.where(and(eq(account.userId, user.id), eq(account.providerId, provider)))
			)
		);
	}
	if (onlineOnly) {
		// Presence is in-memory, so the online set is resolved first and applied
		// to the SQL query to keep pagination and counts exact.
		baseConditions.push(onlineUserIds.length ? inArray(user.id, onlineUserIds) : sql`false`);
	}
	const baseWhere = baseConditions.length ? and(...baseConditions) : undefined;

	const now = new Date();
	const expiringBoundary = new Date(now.getTime() + 7 * 86_400_000);
	const boostyExists = exists(
		db
			.select({ one: sql`1` })
			.from(subscriptionSources)
			.where(
				and(
					eq(subscriptionSources.userId, user.id),
					eq(subscriptionSources.active, true),
					inArray(subscriptionSources.provider, ['telegram', 'discord'])
				)
			)
	);
	const blockedCond = isNotNull(subscriptions.blockedAt);
	const lifetimeCond = eq(subscriptions.isLifetime, true);
	const manualActiveCond = and(
		eq(subscriptions.isLifetime, false),
		gt(subscriptions.manualExpiresAt, now)
	)!;
	const activeCond = and(
		isNull(subscriptions.blockedAt),
		isNull(subscriptions.revokedAt),
		or(lifetimeCond, manualActiveCond, boostyExists)
	)!;
	const boostySummaryCond = and(
		isNull(subscriptions.blockedAt),
		isNull(subscriptions.revokedAt),
		boostyExists
	)!;
	const expiringCond = and(
		isNull(subscriptions.blockedAt),
		isNull(subscriptions.revokedAt),
		eq(subscriptions.isLifetime, false),
		gt(subscriptions.manualExpiresAt, now),
		lte(subscriptions.manualExpiresAt, expiringBoundary)
	)!;

	const [totalRowResult, kpiRowResult] = await Promise.all([
		db.select({ count: count() }).from(user),
		db
			.select({
				allCount: sql<number>`count(*)`,
				active: sql<number>`count(*) FILTER (WHERE ${activeCond})`,
				boosty: sql<number>`count(*) FILTER (WHERE ${boostySummaryCond})`,
				expiring: sql<number>`count(*) FILTER (WHERE ${expiringCond})`,
				lifetime: sql<number>`count(*) FILTER (WHERE ${lifetimeCond})`,
				blocked: sql<number>`count(*) FILTER (WHERE ${blockedCond})`
			})
			.from(user)
			.leftJoin(subscriptions, eq(subscriptions.userId, user.id))
			.where(baseWhere)
	]);
	const totalRow = totalRowResult[0];
	const kpiRow = kpiRowResult[0];
	const baseCount = Number(kpiRow?.allCount ?? 0);
	const active = Number(kpiRow?.active ?? 0);
	const boosty = Number(kpiRow?.boosty ?? 0);
	const expiring = Number(kpiRow?.expiring ?? 0);
	const lifetime = Number(kpiRow?.lifetime ?? 0);
	const blocked = Number(kpiRow?.blocked ?? 0);

	const conditions: SQL[] = [...baseConditions];
	if (subscriptionFilter === 'active') conditions.push(activeCond);
	else if (subscriptionFilter === 'expiring') conditions.push(expiringCond);
	else if (subscriptionFilter === 'lifetime') conditions.push(lifetimeCond);
	else if (subscriptionFilter === 'blocked') conditions.push(blockedCond);
	else if (subscriptionFilter === 'none') conditions.push(sql`NOT (${activeCond})`);

	const where = conditions.length ? and(...conditions) : undefined;
	const filteredTotalCount =
		subscriptionFilter === 'active'
			? active
			: subscriptionFilter === 'expiring'
				? expiring
				: subscriptionFilter === 'lifetime'
					? lifetime
					: subscriptionFilter === 'blocked'
						? blocked
						: subscriptionFilter === 'none'
							? Math.max(0, baseCount - active)
							: baseCount;

	const currentPage = clampPage(
		Number(url.searchParams.get('page') ?? 1),
		filteredTotalCount,
		pageSize
	);
	const offset = (currentPage - 1) * pageSize;

	const orderBy =
		sort === 'oldest'
			? asc(user.createdAt)
			: sort === 'name'
				? asc(user.name)
				: sort === 'role'
					? asc(user.role)
					: desc(user.createdAt);

	const userRows = await db
		.select({
			id: user.id,
			name: user.name,
			role: user.role,
			createdAt: user.createdAt,
			image: user.image,
			customAvatar: user.customAvatar,
			telegramAvatar: user.telegramAvatar,
			discordAvatar: user.discordAvatar,
			telegramOidcUsername: user.telegramOidcUsername,
			discordUsername: user.discordUsername,
			includeInStats: user.includeInStats,
			timecodeAccess: user.timecodeAccess
		})
		.from(user)
		.leftJoin(subscriptions, eq(subscriptions.userId, user.id))
		.where(where)
		.orderBy(orderBy)
		.limit(pageSize)
		.offset(offset);

	const selectedUserId = (url.searchParams.get('user') ?? '').trim();
	const lookupIds = [
		...new Set([...userRows.map((row) => row.id), ...(selectedUserId ? [selectedUserId] : [])])
	];
	const [accounts, summaries, donationSummaries, subscriptionPrice, selectedDirectRows] =
		await Promise.all([
			lookupIds.length
				? db
						.select({
							userId: account.userId,
							providerId: account.providerId,
							accountId: account.accountId
						})
						.from(account)
						.where(inArray(account.userId, lookupIds))
				: Promise.resolve([]),
			getSubscriptionSummaries(lookupIds),
			getDonationSummaries(lookupIds),
			getSubscriptionPricePerDay(),
			selectedUserId && !userRows.some((row) => row.id === selectedUserId)
				? db
						.select({
							id: user.id,
							name: user.name,
							role: user.role,
							createdAt: user.createdAt,
							image: user.image,
							customAvatar: user.customAvatar,
							telegramAvatar: user.telegramAvatar,
							discordAvatar: user.discordAvatar,
							telegramOidcUsername: user.telegramOidcUsername,
							discordUsername: user.discordUsername,
							includeInStats: user.includeInStats,
							timecodeAccess: user.timecodeAccess
						})
						.from(user)
						.where(eq(user.id, selectedUserId))
						.limit(1)
				: Promise.resolve([])
		]);

	const accountsByUser = new Map<string, AccountIdentity[]>();
	for (const accountRow of accounts) {
		const list = accountsByUser.get(accountRow.userId) ?? [];
		list.push({ providerId: accountRow.providerId, accountId: accountRow.accountId });
		accountsByUser.set(accountRow.userId, list);
	}
	const identityByUser = new Map<string, UserIdentity>();
	for (const [userId, userAccounts] of accountsByUser) {
		identityByUser.set(userId, buildIdentity(userId, userAccounts));
	}

	const users = userRows.map((row) => ({
		...row,
		...(identityByUser.get(row.id) ?? buildIdentity(row.id, [])),
		subscription: summaries.get(row.id),
		donations: donationSummaries.get(row.id) ?? {
			totalRub: 0,
			donationsCount: 0,
			lastDonationAt: null
		}
	}));

	let selectedUser = null;
	let selectedEvents: Awaited<ReturnType<typeof listSubscriptionEvents>> = [];
	let selectedDonations: Awaited<ReturnType<typeof listUserDonations>> = [];
	if (selectedUserId) {
		const selectedRow =
			userRows.find((row) => row.id === selectedUserId) ?? selectedDirectRows[0] ?? null;
		if (selectedRow && selectedRow.role !== 'author') {
			const selectedSummary =
				summaries.get(selectedRow.id) ?? (await getSubscriptionSummary(selectedRow.id));
			selectedUser = {
				...selectedRow,
				...(identityByUser.get(selectedRow.id) ?? buildIdentity(selectedRow.id, [])),
				developerLink: null,
				translatorLink: null,
				subscription: selectedSummary,
				donations: donationSummaries.get(selectedRow.id) ?? {
					totalRub: 0,
					donationsCount: 0,
					lastDonationAt: null
				}
			};
			[selectedEvents, selectedDonations] = await Promise.all([
				listSubscriptionEvents(selectedRow.id, 100),
				listUserDonations(selectedRow.id, 30)
			]);
		}
	}

	const [authorRow] = await db
		.select({ id: user.id, name: user.name })
		.from(user)
		.where(eq(user.role, 'author'))
		.limit(1);

	const [aboutPage, translatorRows, newUserGrant] = await Promise.all([
		loadSitePage('about'),
		loadTranslators(),
		getNewUserGrantSettings()
	]);
	const developers = aboutPage.data.developers ?? [];
	const usersWithLinks = users.map((row) => ({
		...row,
		developerLink: developers.find((developer) => developer.userId === row.id) ?? null,
		translatorLink: translatorRows.find((translator) => translator.userId === row.id) ?? null
	}));

	return {
		users: usersWithLinks,
		authorUser: authorRow ?? null,
		selectedUser,
		selectedEvents,
		selectedDonations,
		totalUsers: Number(totalRow?.count ?? 0),
		baseCount,
		filteredTotalCount,
		pagination: {
			currentPage,
			pageSize,
			totalItems: filteredTotalCount
		},
		online: onlineSummary,
		onlineUsers,
		providers,
		filters: { q, role, provider, sort, subscription: subscriptionFilter, online: onlineOnly },
		currentUserId: locals.user?.id ?? '',
		currentUserRole: locals.user?.role ?? 'user',
		subscriptionCounts: { active, boosty, expiring, lifetime, blocked },
		subscriptionConfig: publicSubscriptionConfig(),
		subscriptionPrice,
		newUserGrant
	};
};

export const actions: Actions = {
	markDeveloper: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		const remove = String(form.get('remove') ?? '') === 'true';
		if (!userId) return fail(400, { error: 'Некорректный пользователь' });
		const [target] = await db
			.select({ id: user.id, name: user.name })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (!target) return fail(404, { error: 'Пользователь не найден' });

		const about = await loadSitePage('about');
		const developers = setDeveloperAccount(
			about.data.developers ?? [],
			userId,
			target.name,
			remove
		);
		const linked = (about.data.developers ?? []).some((developer) => developer.userId === userId);
		if (remove || !linked) {
			const data = { ...about.data, developers };
			await db
				.insert(sitePages)
				.values({
					key: 'about',
					title: about.title,
					intro: about.intro,
					content: about.content,
					data
				})
				.onConflictDoUpdate({ target: sitePages.key, set: { data, updatedAt: new Date() } });
		}
		if (linked === remove) {
			await sendSystemNotificationToUser({
				userId,
				title: remove ? 'Статус разработчика снят' : 'Вы указаны разработчиком',
				body: remove
					? 'Вы больше не указаны как разработчик HEDGEHOG.INC.'
					: 'Вы указаны как разработчик HEDGEHOG.INC.',
				href: '/profile'
			});
		}
		return {
			success: true,
			message: remove ? 'Разработчик убран' : 'Пользователь указан разработчиком'
		};
	},
	markTranslator: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		const remove = String(form.get('remove') ?? '') === 'true';
		if (!userId) return fail(400, { error: 'Некорректный пользователь' });
		const [target] = await db
			.select({ id: user.id, name: user.name })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (!target) return fail(404, { error: 'Пользователь не найден' });

		const [linked] = await db
			.select({ id: translators.id })
			.from(translators)
			.where(eq(translators.userId, userId))
			.limit(1);
		if (remove) {
			if (linked)
				await db.update(translators).set({ userId: null }).where(eq(translators.id, linked.id));
		} else if (!linked) {
			await db.insert(translators).values({
				name: target.name,
				role: 'Переводчик',
				userId,
				links: [],
				enabled: true
			});
		}
		if (Boolean(linked) === remove) {
			await sendSystemNotificationToUser({
				userId,
				title: remove ? 'Статус переводчика снят' : 'Вы указаны переводчиком',
				body: remove
					? 'Вы больше не указаны как переводчик HEDGEHOG.INC.'
					: 'Вы указаны как переводчик HEDGEHOG.INC.',
				href: '/profile'
			});
		}
		return {
			success: true,
			message: remove ? 'Переводчик убран' : 'Пользователь указан переводчиком'
		};
	},
	setRole: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const form = await request.formData();
		const id = parseUserId(form.get('id'));
		const role = String(form.get('role') ?? '').trim();
		if (!id || !['admin', 'user'].includes(role)) return fail(400, { error: 'Некорректная роль' });
		const result = await db.transaction(async (tx) => {
			const [target] = await tx
				.select({ role: user.role })
				.from(user)
				.where(eq(user.id, id))
				.for('update')
				.limit(1);
			if (!target) return { status: 404 as const, error: 'Пользователь не найден' };
			if (target.role === 'author') {
				return { status: 400 as const, error: 'Роль автора назначается отдельно' };
			}

			if (target.role === 'admin' && role !== 'admin') {
				const admins = await tx
					.select({ id: user.id })
					.from(user)
					.where(eq(user.role, 'admin'))
					.for('update');
				if (admins.length <= 1) {
					return { status: 400 as const, error: 'Нельзя снять последнего администратора' };
				}
			}

			await tx.update(user).set({ role }).where(eq(user.id, id));
			return { status: 200 as const };
		});
		if (result.status !== 200) return fail(result.status, { error: result.error });
		await sendSystemNotificationToUser({
			userId: id,
			title: role === 'admin' ? 'Вы назначены администратором' : 'Права администратора сняты',
			body:
				role === 'admin'
					? 'Доступ к панели администратора открыт.'
					: 'Ваша роль изменена на пользователя.',
			href: role === 'admin' ? '/admin' : '/profile'
		});
		return { success: true, message: 'Роль обновлена' };
	},

	setTimecodeAccess: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const form = await request.formData();
		const id = parseUserId(form.get('userId'));
		const access = normalizeTimecodeAccess(form.get('timecodeAccess'));
		if (!id) return fail(400, { error: 'Не указан пользователь' });
		if (!(await assertUserExists(id))) return fail(404, { error: 'Пользователь не найден' });
		await db.update(user).set({ timecodeAccess: access }).where(eq(user.id, id));
		await sendSystemNotificationToUser({
			userId: id,
			title:
				access === 'whitelist'
					? 'Вам открыт доступ к предложению таймкодов'
					: access === 'blacklist'
						? 'Доступ к предложению таймкодов ограничен'
						: 'Доступ к предложению таймкодов изменён',
			body:
				access === 'whitelist'
					? 'Теперь вы можете предлагать таймкоды и моменты.'
					: access === 'blacklist'
						? 'Отправка предложений таймкодов ограничена администратором.'
						: 'Применены стандартные правила доступа к предложению таймкодов.',
			href: '/profile/moments'
		});
		return {
			success: true,
			message:
				access === 'whitelist'
					? 'Пользователь добавлен в белый список таймкодов'
					: access === 'blacklist'
						? 'Пользователь добавлен в чёрный список таймкодов'
						: 'Доступ к таймкодам сброшен на обычный'
		};
	},

	setAuthor: async ({ request, locals }) => {
		const admin = requireFullAdmin(locals);
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		const result = await db.transaction(async (tx) => {
			const [target] = await tx
				.select({ role: user.role })
				.from(user)
				.where(eq(user.id, userId))
				.for('update')
				.limit(1);
			if (!target) return { status: 404 as const, error: 'Пользователь не найден' };
			if (target.role === 'author') {
				return { status: 200 as const, alreadyAuthor: true };
			}
			if (target.role === 'admin') {
				const admins = await tx
					.select({ id: user.id })
					.from(user)
					.where(eq(user.role, 'admin'))
					.for('update');
				if (admins.length <= 1) {
					return {
						status: 400 as const,
						error: 'Нельзя перевести последнего администратора в авторы'
					};
				}
			}

			await tx
				.update(user)
				.set({ role: 'user', includeInStats: true })
				.where(eq(user.role, 'author'));
			await tx
				.update(user)
				.set({ role: 'author', includeInStats: false })
				.where(eq(user.id, userId));
			return { status: 200 as const, alreadyAuthor: false };
		});
		if (result.status !== 200) return fail(result.status, { error: result.error });
		if (result.alreadyAuthor) {
			return { success: true, message: 'Этот пользователь уже автор' };
		}
		await sendSystemNotificationToUser({
			userId,
			title: 'Вы назначены автором',
			body: 'Вам открыт доступ к авторским разделам HEDGEHOG.INC.',
			href: '/profile'
		});
		return {
			success: true,
			message: 'Автор назначен',
			authorUserId: userId,
			adminUserId: admin.id
		};
	},

	authorStats: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		if (!(await assertUserExists(userId))) return fail(404, { error: 'Пользователь не найден' });
		const [target] = await db
			.select({ role: user.role, includeInStats: user.includeInStats })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (target?.role !== 'author') return fail(400, { error: 'Пользователь не является автором' });
		const include = !target.includeInStats;
		await db.update(user).set({ includeInStats: include }).where(eq(user.id, userId));
		return {
			success: true,
			message: include ? 'Автор включён в статистику' : 'Автор исключён из статистики',
			userId
		};
	},

	setNewUserGrant: async ({ request, locals }) => {
		const admin = requireFullAdmin(locals);
		const form = await request.formData();
		const enabled = String(form.get('enabled') ?? '') === 'true';
		const days = Math.floor(Number(form.get('days') ?? 0));
		if (!Number.isFinite(days) || days < AUTO_GRANT_MIN_DAYS || days > AUTO_GRANT_MAX_DAYS) {
			return fail(400, {
				error: `Количество дней должно быть от ${AUTO_GRANT_MIN_DAYS} до ${AUTO_GRANT_MAX_DAYS}`
			});
		}
		const saved = await saveNewUserGrantSettings({
			enabled,
			days,
			adminUserId: admin.id
		});
		return {
			success: true,
			message: saved.enabled
				? `Новым пользователям будет выдаваться ${saved.days} ${pluralDays(saved.days)}`
				: 'Автоматическая выдача подписки отключена',
			newUserGrant: saved
		};
	},

	grant: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const admin = locals.user;
		if (!admin) return fail(401, { error: 'Требуется авторизация' });
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		if (!(await assertUserExists(userId))) return fail(404, { error: 'Пользователь не найден' });
		const [grantTarget] = await db
			.select({ role: user.role })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (grantTarget?.role === 'author') {
			return fail(400, { error: 'Автору нельзя выдать подписку из этой панели' });
		}

		const mode = String(form.get('mode') ?? 'days');
		const note = String(form.get('note') ?? '').trim() || null;
		const idempotencyKey = String(form.get('idempotencyKey') ?? '').trim() || null;
		const lifetime = mode === 'lifetime';
		const days = mode === 'days' ? Number(form.get('days') ?? 0) : null;
		const amountRub = mode === 'amount' ? Number(form.get('amountRub') ?? 0) : null;

		try {
			const donorRanksBefore = await captureDonorRankSnapshot();
			const result = await grantManual({
				userId,
				adminUserId: admin.id,
				days,
				amountRub,
				lifetime,
				note,
				idempotencyKey,
				pricePerDay: await getSubscriptionPricePerDay()
			});
			const message = result.isLifetime
				? 'Выдана вечная подписка'
				: `Выдано ${result.days ?? 0} ${pluralDays(result.days ?? 0)}`;
			await sendSystemNotificationToUser({
				userId,
				title: result.isLifetime ? 'Вам выдана вечная подписка' : 'Вам выдана подписка',
				body: message,
				href: '/subscription'
			});
			await notifyDonorRankChanges(donorRanksBefore);
			return { success: true, message, userId };
		} catch (error) {
			if (error instanceof SubscriptionError) return fail(400, { error: error.message, userId });
			throw error;
		}
	},

	adjustSubscription: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const admin = locals.user;
		if (!admin) return fail(401, { error: 'Требуется авторизация' });
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		if (!(await assertUserExists(userId))) return fail(404, { error: 'Пользователь не найден' });
		const [target] = await db
			.select({ role: user.role })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (target?.role === 'author') {
			return fail(400, { error: 'Автору нельзя изменять подписку из этой панели' });
		}

		const mode = String(form.get('mode') ?? 'delta_days');
		const note = String(form.get('note') ?? '').trim() || null;

		try {
			if (mode === 'delta_days') {
				const deltaDays = Number(form.get('deltaDays') ?? 0);
				const res = await adjustManualDays({
					userId,
					deltaDays,
					adminUserId: admin.id,
					note
				});
				const sign = res.deltaDays > 0 ? '+' : '';
				const message = `Срок подписки скорректирован на ${sign}${res.deltaDays} ${pluralDays(Math.abs(res.deltaDays))}`;
				await sendSystemNotificationToUser({
					userId,
					title: 'Срок подписки изменён',
					body: message,
					href: '/subscription'
				});
				return { success: true, message, userId };
			}
			if (mode === 'exact_date') {
				const rawDate = String(form.get('exactDate') ?? '').trim();
				if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
					return fail(400, { error: 'Укажите корректную дату окончания (ГГГГ-ММ-ДД)', userId });
				}
				const expiresAt = new Date(`${rawDate}T23:59:59+03:00`);
				if (Number.isNaN(expiresAt.getTime())) {
					return fail(400, { error: 'Некорректная дата окончания', userId });
				}
				await setManualExpiry(userId, expiresAt, admin.id, note);
				const message = `Дата окончания обновлена на ${rawDate}`;
				await sendSystemNotificationToUser({
					userId,
					title: 'Изменена дата окончания подписки',
					body: message,
					href: '/subscription'
				});
				return { success: true, message, userId };
			}
			if (mode === 'clear') {
				await setManualExpiry(userId, null, admin.id, note ?? 'Сброс ручной подписки');
				await sendSystemNotificationToUser({
					userId,
					title: 'Ручная подписка отменена',
					body: 'Администратор сбросил ручную/вечную подписку.',
					href: '/subscription'
				});
				return { success: true, message: 'Ручная/вечная подписка сброшена', userId };
			}
			return fail(400, { error: 'Неизвестный режим корректировки', userId });
		} catch (error) {
			if (error instanceof SubscriptionError) return fail(400, { error: error.message, userId });
			throw error;
		}
	},

	adjustDonations: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const admin = locals.user;
		if (!admin) return fail(401, { error: 'Требуется авторизация' });
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		if (!(await assertUserExists(userId))) return fail(404, { error: 'Пользователь не найден' });
		const deltaRub = Number(form.get('deltaRub') ?? 0);
		const note = String(form.get('note') ?? '').trim() || null;

		try {
			const donorRanksBefore = await captureDonorRankSnapshot();
			const res = await adjustUserDonations({
				userId,
				deltaRub,
				adminUserId: admin.id,
				note
			});
			const sign = res.deltaRub > 0 ? '+' : '';
			const message = `Баланс донатов скорректирован на ${sign}${res.deltaRub.toLocaleString('ru-RU')} ₽`;
			await sendSystemNotificationToUser({
				userId,
				title: 'Баланс донатов скорректирован',
				body: message,
				href: '/subscription'
			});
			await notifyDonorRankChanges(donorRanksBefore);
			return { success: true, message, userId };
		} catch (error) {
			if (error instanceof SubscriptionError) return fail(400, { error: error.message, userId });
			throw error;
		}
	},

	deleteDonation: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const admin = locals.user;
		if (!admin) return fail(401, { error: 'Требуется авторизация' });
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		const donationId = String(form.get('donationId') ?? '').trim();
		if (!userId || !donationId) return fail(400, { error: 'Некорректные параметры' });
		if (!(await assertUserExists(userId))) return fail(404, { error: 'Пользователь не найден' });

		try {
			const donorRanksBefore = await captureDonorRankSnapshot();
			const res = await deleteUserDonation({
				donationId,
				userId,
				adminUserId: admin.id,
				note: String(form.get('note') ?? '').trim() || null
			});
			const message = `Удалена запись доната на ${res.removedRub.toLocaleString('ru-RU')} ₽`;
			await sendSystemNotificationToUser({
				userId,
				title: 'Запись доната удалена',
				body: message,
				href: '/subscription'
			});
			await notifyDonorRankChanges(donorRanksBefore);
			return { success: true, message, userId };
		} catch (error) {
			if (error instanceof SubscriptionError) return fail(400, { error: error.message, userId });
			throw error;
		}
	},

	revoke: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const admin = locals.user;
		if (!admin) return fail(401, { error: 'Требуется авторизация' });
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		if (!(await assertUserExists(userId))) return fail(404, { error: 'Пользователь не найден' });
		const [target] = await db
			.select({ role: user.role })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (admin.role !== 'admin' && target?.role !== 'user') {
			return fail(403, { error: 'Только администратор может управлять подпиской персонала' });
		}
		const changed = await revokeManual(
			userId,
			admin.id,
			String(form.get('note') ?? '').trim() || null
		);
		if (changed) {
			await sendSystemNotificationToUser({
				userId,
				title: 'Подписка приостановлена',
				body: 'Администратор приостановил вашу подписку.',
				href: '/subscription'
			});
		}
		return {
			success: true,
			message: changed ? 'Подписка приостановлена' : 'Подписка уже приостановлена',
			userId
		};
	},

	restore: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const admin = locals.user;
		if (!admin) return fail(401, { error: 'Требуется авторизация' });
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		if (!(await assertUserExists(userId))) return fail(404, { error: 'Пользователь не найден' });
		const [target] = await db
			.select({ role: user.role })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (admin.role !== 'admin' && target?.role !== 'user') {
			return fail(403, { error: 'Только администратор может управлять подпиской персонала' });
		}
		const changed = await restoreSubscription(
			userId,
			admin.id,
			String(form.get('note') ?? '').trim() || null
		);
		if (changed) {
			await sendSystemNotificationToUser({
				userId,
				title: 'Подписка восстановлена',
				body: 'Администратор восстановил вашу подписку.',
				href: '/subscription'
			});
		}
		return {
			success: true,
			message: changed ? 'Подписка восстановлена' : 'Подписка не была приостановлена',
			userId
		};
	},

	block: async ({ request, locals }) => {
		const admin = requireFullAdmin(locals);
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		if (!userId) return fail(404, { error: 'Пользователь не найден' });
		const [target] = await db
			.select({ id: user.id, role: user.role })
			.from(user)
			.where(eq(user.id, userId))
			.limit(1);
		if (!target) return fail(404, { error: 'Пользователь не найден' });
		const block = String(form.get('blocked') ?? '1') === '1';
		if (block && userId === admin.id) {
			return fail(400, { error: 'Нельзя заблокировать самого себя' });
		}
		if (block && admin.role !== 'admin' && target.role !== 'user') {
			return fail(403, { error: 'Только администратор может блокировать персонал' });
		}
		const reason = String(form.get('reason') ?? '').trim() || null;
		await setBlocked(userId, block, admin.id, reason);
		await sendSystemNotificationToUser({
			userId,
			title: block ? 'Аккаунт заблокирован' : 'Аккаунт разблокирован',
			body: block
				? reason
					? 'Причина: ' + reason
					: 'Доступ к аккаунту ограничен администратором.'
				: 'Доступ к аккаунту восстановлен.',
			href: '/profile'
		});
		return {
			success: true,
			message: block ? 'Аккаунт заблокирован, сессии завершены' : 'Аккаунт разблокирован',
			userId
		};
	},

	check: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const form = await request.formData();
		const userId = parseUserId(form.get('userId'));
		if (!(await assertUserExists(userId))) return fail(404, { error: 'Пользователь не найден' });
		const result = await checkAllSubscriptionSources(userId);
		const messages = [result.telegram.message, result.discord.message].filter(Boolean);
		const message = messages.join(' · ');
		await sendSystemNotificationToUser({
			userId,
			title: 'Проверка источников подписки завершена',
			body: message || 'Источники подписки проверены.',
			href: '/subscription'
		});
		return { success: true, message, userId };
	},

	setPrice: async ({ request, locals }) => {
		requireFullAdmin(locals);
		const admin = locals.user;
		if (!admin) return fail(401, { error: 'Требуется авторизация' });
		const form = await request.formData();
		const newPrice = Number(form.get('newPrice') ?? 0);
		const scope = String(form.get('scope') ?? 'new') === 'all' ? 'all' : 'new';
		try {
			const result = await setSubscriptionPrice({
				newPrice,
				scope,
				adminUserId: admin.id
			});
			const scopeText = result.scope === 'all' ? 'с пересчётом остатка' : 'только для новых';
			return {
				success: true,
				message: `Цена дня: ${result.oldPrice} → ${result.newPrice} ₽ (${scopeText}). Пересчитано: ${result.repricedCount}, уведомлено: ${result.noticedCount}.`
			};
		} catch (error) {
			if (error instanceof PriceChangeError) return fail(400, { error: error.message });
			throw error;
		}
	}
};
