import test from 'node:test';
import assert from 'node:assert/strict';
import { pluralRu } from '$lib/shared/lib/utils/plural';

test('Russian plural picks the singular form for 1 and 21', () => {
	assert.equal(pluralRu(1, 'том', 'тома', 'томов'), 'том');
	assert.equal(pluralRu(21, 'том', 'тома', 'томов'), 'том');
});

test('Russian plural picks the few form for 2-4 and 22-24', () => {
	assert.equal(pluralRu(2, 'том', 'тома', 'томов'), 'тома');
	assert.equal(pluralRu(3, 'том', 'тома', 'томов'), 'тома');
	assert.equal(pluralRu(22, 'том', 'тома', 'томов'), 'тома');
});

test('Russian plural picks the many form for 0, 5-20 and 11-14', () => {
	assert.equal(pluralRu(0, 'том', 'тома', 'томов'), 'томов');
	assert.equal(pluralRu(5, 'том', 'тома', 'томов'), 'томов');
	assert.equal(pluralRu(11, 'том', 'тома', 'томов'), 'томов');
	assert.equal(pluralRu(14, 'том', 'тома', 'томов'), 'томов');
});
