import test from 'node:test';
import assert from 'node:assert/strict';
import { isApplePlatform } from '$lib/shared/lib/utils/platform';

test('detects Apple devices and not Android/Windows', () => {
	assert.equal(isApplePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), true);
	assert.equal(isApplePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)'), true);
	assert.equal(isApplePlatform('Macintosh', 'MacIntel', 5), true);
	assert.equal(isApplePlatform('Mozilla/5.0 (Linux; Android 15)', 'Linux armv8l'), false);
	assert.equal(isApplePlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32'), false);
});
