import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	boundedText,
	isOpenableUrl,
	isValidContentStatus,
	isValidThemeColor,
	timestampSeconds
} from '$lib/shared/lib/utils/validation';

test('boundedText trims and rejects empty/oversized/non-string values', () => {
	assert.equal(boundedText('  abc  '), 'abc');
	assert.equal(boundedText(''), null);
	assert.equal(boundedText('   '), null);
	assert.equal(boundedText('x'.repeat(129)), null);
	assert.equal(boundedText('x'.repeat(128)), 'x'.repeat(128));
	assert.equal(boundedText(42), null);
});

test('timestampSeconds accepts only finite 0..86400 values and floors', () => {
	assert.equal(timestampSeconds(12.9), 12);
	assert.equal(timestampSeconds(0), 0);
	assert.equal(timestampSeconds(86_400), 86_400);
	assert.equal(timestampSeconds(-1), null);
	assert.equal(timestampSeconds(86_401), null);
	assert.equal(timestampSeconds(Number.NaN), null);
	assert.equal(timestampSeconds('12'), null);
});

test('isValidContentStatus and isValidThemeColor enforce DB check constraints', () => {
	assert.equal(isValidContentStatus('ongoing'), true);
	assert.equal(isValidContentStatus('completed'), true);
	assert.equal(isValidContentStatus('hiatus'), true);
	assert.equal(isValidContentStatus('dropped'), true);
	assert.equal(isValidContentStatus('archived'), false);
	assert.equal(isValidThemeColor('a1b2c3'), true);
	assert.equal(isValidThemeColor('FF00AA'), true);
	assert.equal(isValidThemeColor('#ff00aa'), false);
	assert.equal(isValidThemeColor('zzz'), false);
});

test('isOpenableUrl allows only site paths and http(s) URLs', () => {
	assert.equal(isOpenableUrl('/admin/errors'), true);
	assert.equal(isOpenableUrl('//evil.example'), false);
	assert.equal(isOpenableUrl('https://example.com/x'), true);
	assert.equal(isOpenableUrl('http://example.com'), true);
	assert.equal(isOpenableUrl('javascript:alert(1)'), false);
	assert.equal(isOpenableUrl(''), false);
	assert.equal(isOpenableUrl(null), false);
});
