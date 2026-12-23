/**
 * One-off backfill of historical activity days into user_visit_days from
 * timestamps already stored for explicit user activity. Dates use the same
 * fixed Moscow UTC+3 day key as moscowDateKey(); rows before the account was
 * registered (e.g. imported donation history) are ignored.
 * Idempotent: INSERT ... ON CONFLICT.
 *
 * Usage: DATABASE_URL=... node --import tsx scripts/backfill-activity-days.ts
 */
import postgres from 'postgres';

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
	console.error('DATABASE_URL is required');
	process.exit(1);
}

const sql = postgres(databaseUrl, { max: 1 });

const sourceSql = [
	`select 'user' src, id as user_id, created_at at from "user" where created_at is not null`,
	`select 'account', user_id, created_at from account where created_at is not null`,
	`select 'session', user_id, created_at from session where created_at is not null`,
	`select 'listening_history_start', user_id, started_at from listening_history`,
	`select 'listening_history_end', user_id, ended_at from listening_history`,
	`select 'listening_sessions', user_id, started_at from listening_sessions where user_id is not null`,
	`select 'listening_progress', user_id, updated_at from listening_progress where updated_at is not null`,
	`select 'bookmarks', user_id, created_at from bookmarks where created_at is not null`,
	`select 'chapter_likes', user_id, created_at from chapter_likes where created_at is not null`,
	`select 'volume_likes', user_id, created_at from volume_likes where created_at is not null`,
	`select 'moment_submissions', user_id, created_at from moment_submissions where created_at is not null`,
	`select 'shared_clips', user_id, created_at from shared_clips where created_at is not null`,
	`select 'donation_ledger', user_id, created_at from donation_ledger where user_id is not null and created_at is not null`,
	`select 'broadcast_listeners_join', user_id, joined_at from broadcast_listeners`,
	`select 'broadcast_listeners_seen', user_id, last_seen_at from broadcast_listeners where last_seen_at is not null`,
	`select 'broadcast_messages', user_id, created_at from broadcast_messages where user_id is not null and created_at is not null`,
	`select 'broadcast_reactions', user_id, created_at from broadcast_reactions where created_at is not null`,
	`select 'broadcast_views_start', user_id, started_at from broadcast_views`,
	`select 'broadcast_views_seen', user_id, last_seen_at from broadcast_views where last_seen_at is not null`,
	`select 'broadcast_progress', user_id, updated_at from broadcast_progress where updated_at is not null`,
	`select 'notification_read', user_id, read_at from notifications where read_at is not null`,
	`select 'subscription_notice_dismiss', user_id, dismissed_at from subscription_price_notices where dismissed_at is not null`,
	`select 'user_preferences', user_id, updated_at from user_preferences where updated_at is not null`,
	`select 'push_subscription', user_id, created_at from push_subscriptions`,
	`select 'push_subscription_updated', user_id, updated_at from push_subscriptions where updated_at is not null`,
	`select 'crypto_wallet', user_id, created_at from user_crypto_wallets where created_at is not null`,
	`select 'crypto_wallet_verified', user_id, verified_at from user_crypto_wallets where verified_at is not null`,
	`select 'app_error_first', user_id, first_seen_at from app_error_logs where user_id is not null`,
	`select 'app_error_last', user_id, last_seen_at from app_error_logs where user_id is not null`
].join('\n union all \n');

const candidateSql = `
select 'daily_listening_stats' src, user_id, date::text as day
	from daily_listening_stats where user_id is not null
union all
select src, user_id, to_char((at + interval '3 hours'), 'YYYY-MM-DD') as day
	from (${sourceSql}) activity
`;

const insertSql = `
insert into user_visit_days (user_id, date)
select distinct c.user_id, c.day
	from (${candidateSql}) c
	join "user" u on u.id = c.user_id
	where c.user_id is not null
		and c.day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
		and c.day >= to_char(u.created_at + interval '3 hours', 'YYYY-MM-DD')
		and c.day <= to_char(now() + interval '3 hours', 'YYYY-MM-DD')
	on conflict (user_id, date) do nothing
	returning user_id, date
`;

try {
	const [before] = await sql<
		{ count: number }[]
	>`select count(*)::int as count from user_visit_days`;
	const inserted = await sql.unsafe(insertSql);
	const [after] = await sql<
		{ count: number }[]
	>`select count(*)::int as count from user_visit_days`;
	console.log(
		JSON.stringify({ before: before.count, inserted: inserted.length, after: after.count })
	);
} finally {
	await sql.end({ timeout: 5 });
}
