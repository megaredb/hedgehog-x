import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripChapterNumberPrefix } from '$lib/shared/lib/utils/chapter-title';

test('stripChapterNumberPrefix removes a matching Глава N prefix', () => {
	assert.equal(stripChapterNumberPrefix('Глава 11: Поддержка', 11), 'Поддержка');
	assert.equal(stripChapterNumberPrefix('Глава 3. Начало Контратаки', 3), 'Начало Контратаки');
	assert.equal(stripChapterNumberPrefix('Глава 7 — Финал', 7), 'Финал');
	assert.equal(stripChapterNumberPrefix('Глава 5', 5), '');
});

test('stripChapterNumberPrefix keeps titles without a matching prefix', () => {
	assert.equal(stripChapterNumberPrefix('Пролог', 1), 'Пролог');
	assert.equal(stripChapterNumberPrefix('Глава 4: Чужая', 5), 'Глава 4: Чужая');
	assert.equal(stripChapterNumberPrefix('Глава N', 1), 'Глава N');
	assert.equal(stripChapterNumberPrefix('  ', 1), '');
});
