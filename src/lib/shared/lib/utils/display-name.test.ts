import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeDisplayName } from '$lib/shared/lib/utils/display-name';

test('display name strips bidi/zero-width characters', () => {
	assert.equal(sanitizeDisplayName('Админ\u202e\u200bистрация'), 'Администрация');
	assert.equal(sanitizeDisplayName('  Иван\n\tПетров  '), 'Иван Петров');
});

test('display name falls back for empty or non-string input', () => {
	assert.equal(sanitizeDisplayName('\u200b'), 'Гость');
	assert.equal(sanitizeDisplayName(null), 'Гость');
	assert.equal(sanitizeDisplayName('', ''), '');
});
