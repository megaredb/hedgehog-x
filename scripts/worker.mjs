#!/usr/bin/env node
/**
 * Polls POST /api/cron/worker while the SvelteKit app is running.
 * Usage:
 *   CRON_SECRET=... WORKER_URL=https://app.example node scripts/worker.mjs
 *   CRON_SECRET=... WORKER_URL=http://127.0.0.1:3000 node scripts/worker.mjs --once
 * The endpoint is safe to call from several workers/cron ticks at once: every
 * queue uses PostgreSQL leases/atomic claims.
 */
const url = (process.env.WORKER_URL ?? process.env.ORIGIN ?? 'http://127.0.0.1:3000').replace(
	/\/$/,
	''
);
const secret = process.env.CRON_SECRET?.trim();
if (!secret) {
	console.error('CRON_SECRET is required');
	process.exit(1);
}
const intervalMs = Math.max(1000, Number(process.env.WORKER_INTERVAL_MS ?? 5000) || 5000);
const once = process.argv.includes('--once');
let stopping = false;
process.on('SIGINT', () => {
	stopping = true;
});
process.on('SIGTERM', () => {
	stopping = true;
});

async function tick() {
	try {
		const response = await fetch(url + '/api/cron/worker', {
			method: 'POST',
			headers: { authorization: 'Bearer ' + secret },
			signal: AbortSignal.timeout(30_000)
		});
		const body = await response.json().catch(() => null);
		if (!response.ok) {
			console.error('worker tick failed', response.status, body);
			return false;
		}
		console.log(new Date().toISOString(), 'worker tick', JSON.stringify(body));
		return true;
	} catch (error) {
		console.error('worker tick error', error instanceof Error ? error.message : String(error));
		return false;
	}
}

if (once) {
	process.exit((await tick()) ? 0 : 1);
} else {
	while (!stopping) {
		const started = Date.now();
		await tick();
		const waitMs = Math.max(0, intervalMs - (Date.now() - started));
		if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
	}
}
