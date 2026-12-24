import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRobotsTxt } from '$lib/server/robots';

test('blocks indexing when DISALLOW_INDEXING is enabled', () => {
	assert.equal(
		buildRobotsTxt('https://dev.hedgehog-inc.one', true),
		'User-agent: *\nDisallow: /\n'
	);
});

test('allows public routes and points to active origin sitemap in prod', () => {
	const txt = buildRobotsTxt('https://ru.hedgehog-inc.one/', false);
	assert.ok(txt.includes('Disallow: /admin'));
	assert.ok(txt.includes('Disallow: /api'));
	assert.ok(txt.includes('Sitemap: https://ru.hedgehog-inc.one/sitemap.xml'));
});
