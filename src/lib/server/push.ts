import { createLogger } from '$lib/shared/lib/logger';
import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { pushSubscriptions } from '$lib/server/db/schema';
import {
	buildPushRequest,
	loadVapidConfig,
	type PushSubscriptionKeys,
	type VapidConfig
} from '$lib/server/push-crypto';

const log = createLogger('Push');
const PUSH_CONCURRENCY = 8;
/** Upper bound of browsers/devices a single account can register for push. */
export const MAX_PUSH_DEVICES_PER_USER = 10;

export class PushSubscriptionOwnershipError extends Error {
	constructor() {
		super('Push subscription endpoint belongs to another user');
		this.name = 'PushSubscriptionOwnershipError';
	}
}

export class PushDeviceLimitError extends Error {
	readonly limit: number;

	constructor(limit: number) {
		super(`Push device limit reached (${limit})`);
		this.name = 'PushDeviceLimitError';
		this.limit = limit;
	}
}

type PushDeviceRow = { endpoint: string; userAgent: string | null; deviceKey: string | null };

function pushDeviceIdentity(row: PushDeviceRow): string {
	return (
		row.deviceKey ?? (row.userAgent ? 'legacy-ua:' + row.userAgent : 'endpoint:' + row.endpoint)
	);
}

/** Counts distinct browsers/devices using the same grouping as delivery. */
export function countPushDevices(rows: PushDeviceRow[]): number {
	const devices = new Set<string>();
	for (const row of rows) devices.add(pushDeviceIdentity(row));
	return devices.size;
}

export type PushSubscriptionInput = PushSubscriptionKeys;

export interface PushDispatchItem {
	userId: string;
	/** Notification row id, used by the service worker to mark it read on click. */
	notificationId?: string | null;
	title: string;
	body: string;
	url: string;
	tag: string;
	icon?: string | null;
}

export interface PushDispatchResult {
	attempted: number;
	sent: number;
	failed: number;
}

function toBase64Url(value: Buffer): string {
	return value.toString('base64url');
}

export function getVapidConfig(): VapidConfig | null {
	const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() ?? '';
	const subject = process.env.VAPID_SUBJECT?.trim() ?? '';
	if (!privateKey || !subject) return null;
	return loadVapidConfig(privateKey, subject);
}

export function getVapidPublicKey(): string | null {
	const config = getVapidConfig();
	return config ? toBase64Url(config.publicKey) : null;
}

export function isPushConfigured(): boolean {
	return Boolean(getVapidConfig());
}

const DEFAULT_PUSH_HOST_SUFFIXES = [
	'push.apple.com',
	'fcm.googleapis.com',
	'push.services.mozilla.com',
	'notify.windows.com'
];

export function isAllowedPushEndpoint(url: URL): boolean {
	if (url.protocol !== 'https:' || url.username || url.password) return false;
	const configured = (process.env.PUSH_ENDPOINT_ALLOWLIST ?? '')
		.split(',')
		.map((suffix) => suffix.trim().toLowerCase())
		.filter(Boolean);
	const allowed = configured.length > 0 ? configured : DEFAULT_PUSH_HOST_SUFFIXES;
	const host = url.hostname.toLowerCase();
	return allowed.some((suffix) => host === suffix || host.endsWith('.' + suffix));
}

export function parsePushSubscriptionInput(value: unknown): PushSubscriptionInput | null {
	if (!value || typeof value !== 'object') return null;
	const raw = value as { endpoint?: unknown; keys?: unknown };
	if (typeof raw.endpoint !== 'string') return null;
	const endpoint = raw.endpoint.trim();
	if (!endpoint || endpoint.length > 4096) return null;
	try {
		const url = new URL(endpoint);
		if (!isAllowedPushEndpoint(url)) return null;
	} catch {
		return null;
	}
	if (!raw.keys || typeof raw.keys !== 'object') return null;
	const keys = raw.keys as { p256dh?: unknown; auth?: unknown };
	if (typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string') return null;
	const p256dh = keys.p256dh.trim();
	const auth = keys.auth.trim();
	if (!p256dh || p256dh.length > 255 || !auth || auth.length > 255) return null;
	try {
		if (Buffer.from(p256dh, 'base64url').length !== 65) return null;
		if (Buffer.from(auth, 'base64url').length !== 16) return null;
	} catch {
		return null;
	}
	return { endpoint, p256dh, auth };
}

export async function savePushSubscription(
	userId: string,
	subscription: PushSubscriptionInput,
	userAgent: string | null,
	deviceKey: string | null = null,
	quiet?: boolean
): Promise<boolean> {
	const normalizedAgent = userAgent?.slice(0, 512) ?? null;
	return db.transaction(async (tx) => {
		// Ownership is enforced in the upsert itself: an endpoint already owned by
		// another account is never re-bound (zero returned rows -> 409 at the route).
		const [saved] = await tx
			.insert(pushSubscriptions)
			.values({
				userId,
				endpoint: subscription.endpoint,
				p256dh: subscription.p256dh,
				auth: subscription.auth,
				userAgent: normalizedAgent,
				deviceKey,
				quiet: quiet === true
			})
			.onConflictDoUpdate({
				target: pushSubscriptions.endpoint,
				set: {
					userId,
					p256dh: subscription.p256dh,
					auth: subscription.auth,
					userAgent: normalizedAgent,
					deviceKey,
					...(quiet === undefined ? {} : { quiet }),
					updatedAt: new Date()
				},
				setWhere: eq(pushSubscriptions.userId, userId)
			})
			.returning({ quiet: pushSubscriptions.quiet });
		if (!saved) throw new PushSubscriptionOwnershipError();
		if (deviceKey) {
			// One browser/device can produce a new endpoint after its site data was
			// cleared. Replace older subscriptions of this device instead of counting
			// them as new devices forever.
			await tx
				.delete(pushSubscriptions)
				.where(
					and(
						eq(pushSubscriptions.userId, userId),
						eq(pushSubscriptions.deviceKey, deviceKey),
						ne(pushSubscriptions.endpoint, subscription.endpoint)
					)
				);
			if (normalizedAgent) {
				// Legacy rows created before deviceKey existed: group them by UA when
				// the same browser re-subscribes after a cache reset.
				await tx
					.delete(pushSubscriptions)
					.where(
						and(
							eq(pushSubscriptions.userId, userId),
							isNull(pushSubscriptions.deviceKey),
							eq(pushSubscriptions.userAgent, normalizedAgent),
							ne(pushSubscriptions.endpoint, subscription.endpoint)
						)
					);
			}
		}
		const rows = await tx
			.select({
				endpoint: pushSubscriptions.endpoint,
				userAgent: pushSubscriptions.userAgent,
				deviceKey: pushSubscriptions.deviceKey
			})
			.from(pushSubscriptions)
			.where(eq(pushSubscriptions.userId, userId));
		if (countPushDevices(rows) > MAX_PUSH_DEVICES_PER_USER) {
			throw new PushDeviceLimitError(MAX_PUSH_DEVICES_PER_USER);
		}
		return saved.quiet;
	});
}

export async function removePushSubscription(userId: string, endpoint: string): Promise<number> {
	if (!endpoint) return 0;
	const deleted = await db
		.delete(pushSubscriptions)
		.where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)))
		.returning({ id: pushSubscriptions.id });
	return deleted.length;
}

export async function countPushSubscriptionsForUser(userId: string): Promise<number> {
	const rows = await db
		.select({
			endpoint: pushSubscriptions.endpoint,
			userAgent: pushSubscriptions.userAgent,
			deviceKey: pushSubscriptions.deviceKey
		})
		.from(pushSubscriptions)
		.where(eq(pushSubscriptions.userId, userId));
	return countPushDevices(rows);
}

export async function dispatchPushNotifications(
	items: PushDispatchItem[]
): Promise<PushDispatchResult> {
	const result: PushDispatchResult = { attempted: 0, sent: 0, failed: 0 };
	if (items.length === 0) return result;
	const vapid = getVapidConfig();
	if (!vapid) {
		log.debug('VAPID is not configured; push delivery skipped');
		return result;
	}
	const userIds = [...new Set(items.map((item) => item.userId).filter(Boolean))];
	if (userIds.length === 0) return result;
	const subscriptions = await db
		.select({
			userId: pushSubscriptions.userId,
			endpoint: pushSubscriptions.endpoint,
			p256dh: pushSubscriptions.p256dh,
			auth: pushSubscriptions.auth,
			userAgent: pushSubscriptions.userAgent,
			deviceKey: pushSubscriptions.deviceKey,
			updatedAt: pushSubscriptions.updatedAt,
			quiet: pushSubscriptions.quiet
		})
		.from(pushSubscriptions)
		.where(inArray(pushSubscriptions.userId, userIds));
	if (subscriptions.length === 0) return result;
	// During the transition from legacy rows (no deviceKey) group by UA as well,
	// choosing the newest endpoint per browser/device. This avoids duplicate
	// deliveries after a cache reset even before the next settings sync.
	const latestByDevice = new Map<string, (typeof subscriptions)[number]>();
	for (const subscription of subscriptions) {
		const key = pushDeviceIdentity(subscription);
		const mapKey = subscription.userId + ':' + key;
		const previous = latestByDevice.get(mapKey);
		if (
			!previous ||
			new Date(subscription.updatedAt).getTime() > new Date(previous.updatedAt).getTime()
		) {
			latestByDevice.set(mapKey, subscription);
		}
	}
	const byUser = new Map<string, typeof subscriptions>();
	for (const subscription of latestByDevice.values()) {
		const list = byUser.get(subscription.userId) ?? [];
		list.push(subscription);
		byUser.set(subscription.userId, list);
	}
	const jobs: Array<{
		endpoint: string;
		payload: Buffer;
		headers: Record<string, string>;
	}> = [];
	for (const item of items) {
		const userSubscriptions = byUser.get(item.userId) ?? [];
		for (const subscription of userSubscriptions) {
			try {
				const payload = Buffer.from(
					JSON.stringify({
						title: item.title,
						body: item.body,
						url: item.url,
						tag: item.tag,
						notificationId: item.notificationId ?? null,
						silent: Boolean(subscription.quiet),
						icon: item.icon ?? '/pwa-192x192.png',
						badge: '/pwa-192x192.png'
					}),
					'utf8'
				);
				const request = buildPushRequest(
					{
						endpoint: subscription.endpoint,
						p256dh: subscription.p256dh,
						auth: subscription.auth
					},
					payload,
					{ vapid, urgency: subscription.quiet ? 'low' : 'normal' }
				);
				jobs.push({
					endpoint: subscription.endpoint,
					payload: request.body,
					headers: request.headers
				});
			} catch (error) {
				log.warn('Push payload preparation failed', error);
				result.failed++;
			}
		}
	}
	const deadEndpoints = new Set<string>();
	let nextJob = 0;
	async function worker(): Promise<void> {
		while (nextJob < jobs.length) {
			const job = jobs[nextJob++];
			result.attempted++;
			try {
				const response = await fetch(job.endpoint, {
					method: 'POST',
					headers: job.headers,
					body: new Uint8Array(job.payload),
					signal: AbortSignal.timeout(15_000)
				});
				if (response.ok) {
					result.sent++;
				} else {
					result.failed++;
					if (response.status === 404 || response.status === 410) deadEndpoints.add(job.endpoint);
					log.warn('Push service rejected notification', response.status);
				}
			} catch (error) {
				result.failed++;
				log.warn('Push delivery failed', error);
			}
		}
	}
	await Promise.all(
		Array.from({ length: Math.min(PUSH_CONCURRENCY, Math.max(1, jobs.length)) }, worker)
	);
	if (deadEndpoints.size > 0) {
		await db
			.delete(pushSubscriptions)
			.where(inArray(pushSubscriptions.endpoint, [...deadEndpoints]))
			.catch((error) => log.warn('Failed to prune expired push subscriptions', error));
	}
	return result;
}
