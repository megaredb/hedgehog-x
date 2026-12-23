import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));

test('strings: every leaf key is referenced by production code (COPY-42 guard)', () => {
	const result = spawnSync(process.execPath, ['scripts/check-unused-strings.mjs'], {
		cwd: repoRoot,
		encoding: 'utf8'
	});
	assert.equal(
		result.status,
		0,
		`Unused string keys detected:\n${result.stderr || result.stdout || result.error?.message || 'unknown error'}`
	);
	assert.match(
		result.stdout,
		/^OK: \d+ public \+ \d+ admin keys, all used \(\d+ files scanned\)\.$/m
	);
});
