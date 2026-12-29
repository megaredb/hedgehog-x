import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function source(relativePath: string): string {
	return readFileSync(resolve(process.cwd(), relativePath), 'utf8');
}

/** The page `load` export only — actions below it may legitimately write. */
function loadSection(relativePath: string): string {
	const text = source(relativePath);
	const start = text.indexOf('export const load');
	assert.ok(start >= 0, relativePath + ' has no load export');
	const end = text.indexOf('export const actions', start);
	return text.slice(start, end === -1 ? undefined : end);
}

describe('GET loads stay read-only (COR-08 / COR-11)', () => {
	it('clip page load does not insert clip views, bump viewsCount or read IP/UA', () => {
		const load = loadSection('src/lib/server/bookmark-clip-page.ts');
		assert.doesNotMatch(load, /sharedClipViews/);
		assert.doesNotMatch(load, /\.insert\(/);
		assert.doesNotMatch(load, /\.update\(/);
		assert.doesNotMatch(load, /getClientAddress|user-agent/i);
	});

	it('clip views are recorded by a POST endpoint, not by a GET handler', () => {
		const endpoint = source('src/routes/api/clips/[id]/view/+server.ts');
		assert.match(endpoint, /export const POST/);
		assert.match(endpoint, /recordClipView/);
		assert.doesNotMatch(endpoint, /export const GET/);
	});

	it('subscription load does not run balance billing', () => {
		const text = source('src/lib/server/subscription-page.ts');
		const load = loadSection('src/lib/server/subscription-page.ts');
		assert.doesNotMatch(load, /processBalanceBilling/);
		assert.match(load, /getBalanceRub/);
		assert.match(text, /processBalance:\s*async/);
		const page = source('src/lib/features/subscription/ui/SubscriptionPage.svelte');
		assert.match(page, /BalanceBillingTrigger/);
		const trigger = source('src/lib/features/subscription/ui/BalanceBillingTrigger.svelte');
		assert.match(trigger, /action="\?\/processBalance"/);
		assert.match(trigger, /requestSubmit\(\)/);
	});

	it('admin broadcasts load does not sync broadcasts and limits the page rows', () => {
		const text = source('src/lib/server/admin-broadcasts-page.ts');
		const load = loadSection('src/lib/server/admin-broadcasts-page.ts');
		assert.doesNotMatch(load, /syncBroadcast\s*\(/);
		assert.doesNotMatch(load, /applyBroadcastSyncState/);
		assert.match(load, /\.limit\(PAGE_SIZE\)/);
		assert.match(load, /\.offset\(/);
		assert.match(text, /syncDueBroadcasts/);
		assert.match(text, /syncBroadcasts:\s*async/);
		const page = source('src/lib/features/admin/ui/broadcasts/AdminBroadcastsPage.svelte');
		assert.match(page, /PaginationBar/);
		assert.doesNotMatch(page, /\?\/syncBroadcasts/);
	});
});
