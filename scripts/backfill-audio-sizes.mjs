#!/usr/bin/env node
/**
 * One-time idempotent backfill for `chapters.audio_size_bytes` and
 * `chapter_audio_versions.audio_size_bytes` using R2 HeadObject.
 *
 * Usage:
 *   DATABASE_URL=... R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... R2_BUCKET_NAME=... \
 *     node scripts/backfill-audio-sizes.mjs          # dry-run
 *   ...same env... node scripts/backfill-audio-sizes.mjs --apply  # writes to Postgres
 */
import postgres from 'postgres';
import { HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';

const apply = process.argv.includes('--apply');
const databaseUrl = process.env.DATABASE_URL;
const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucket = process.env.R2_BUCKET_NAME;

if (!databaseUrl) {
	console.error('DATABASE_URL is required');
	process.exit(1);
}
if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
	console.error(
		'R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME are required'
	);
	process.exit(1);
}

const sql = postgres(databaseUrl);
const s3 = new S3Client({
	region: 'auto',
	endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
	credentials: { accessKeyId, secretAccessKey }
});

function extractKey(url) {
	if (!url || typeof url !== 'string') return null;
	if (url.startsWith('/api/media/')) {
		return decodeURIComponent(url.slice('/api/media/'.length).replace(/^\/+/, ''));
	}
	try {
		const parsed = new URL(url);
		return decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
	} catch {
		return null;
	}
}

async function headSize(url) {
	const key = extractKey(url);
	if (!key) return null;
	try {
		const res = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
		return typeof res.ContentLength === 'number' && res.ContentLength > 0
			? res.ContentLength
			: null;
	} catch {
		return null;
	}
}

async function backfillTable(tableName) {
	const rows = await sql.unsafe(
		`SELECT id, audio_url FROM ${tableName} WHERE audio_size_bytes IS NULL`
	);
	console.log(`[${tableName}] Found ${rows.length} rows without audio_size_bytes`);
	let updated = 0;
	let missed = 0;
	for (const row of rows) {
		const size = await headSize(row.audio_url);
		if (size == null) {
			missed += 1;
			continue;
		}
		if (apply) {
			await sql.unsafe(`UPDATE ${tableName} SET audio_size_bytes = $1 WHERE id = $2`, [
				size,
				row.id
			]);
		}
		updated += 1;
	}
	console.log(
		`[${tableName}] ${apply ? 'Updated' : 'Would update'}: ${updated}, skipped/not found: ${missed}`
	);
}

try {
	await backfillTable('chapters');
	await backfillTable('chapter_audio_versions');
} finally {
	await sql.end();
}
