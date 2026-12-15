import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	formatDuration,
	formatLocalDateTime,
	formatLocalDateTimeInput,
	formatMoscowDateTime,
	formatMoscowLocalDateTimeInput,
	formatUtcOffsetLabel,
	localDateTimeInputToIso,
	parseBroadcastStartDateTime,
	parseIsoDateTime,
	parseMoscowLocalDateTime
} from './time';

test('parses datetime-local values as Moscow time', () => {
	assert.equal(
		parseMoscowLocalDateTime('2026-11-27T22:10')?.toISOString(),
		'2026-11-27T19:10:00.000Z'
	);
	assert.equal(
		parseMoscowLocalDateTime('2026-01-01T00:30')?.toISOString(),
		'2025-12-31T21:30:00.000Z'
	);
	assert.equal(parseMoscowLocalDateTime('2026-02-30T12:00'), null);
	assert.equal(parseMoscowLocalDateTime('not-a-date'), null);
});

test('formats Moscow datetime-local input and admin display', () => {
	assert.equal(formatMoscowLocalDateTimeInput('2026-11-27T19:10:00.000Z'), '2026-11-27T22:10');
	assert.match(formatMoscowDateTime('2026-11-27T19:10:00.000Z'), /22:10/);
});

test('formats local datetime-local input across explicit timezones without 24:xx', () => {
	assert.equal(
		formatLocalDateTimeInput('2026-12-12T23:15:00.000Z', 'Europe/Warsaw'),
		'2026-12-13T00:15'
	);
	assert.equal(
		formatLocalDateTimeInput('2026-11-27T19:10:00.000Z', 'Asia/Almaty'),
		'2026-11-28T00:10'
	);
	assert.equal(
		formatLocalDateTimeInput('2026-11-27T19:10:00.000Z', 'America/New_York'),
		'2026-11-27T14:10'
	);
	assert.equal(formatLocalDateTimeInput('not-a-date', 'Europe/Warsaw'), '');
});

test('converts valid local datetime-local input to ISO and rejects invalid dates', () => {
	const converted = localDateTimeInputToIso('2026-05-10T14:30');
	assert.ok(converted.endsWith('Z'));
	const parsed = new Date(converted);
	assert.equal(parsed.getFullYear(), 2026);
	assert.equal(parsed.getMonth(), 4);
	assert.equal(parsed.getDate(), 10);
	assert.equal(parsed.getHours(), 14);
	assert.equal(parsed.getMinutes(), 30);

	assert.equal(localDateTimeInputToIso('2026-02-30T12:00'), '');
	assert.equal(localDateTimeInputToIso('not-a-date'), '');
});

test('parses strict ISO timestamps with offset and validates bounds', () => {
	assert.equal(
		parseIsoDateTime('2026-12-13T18:00:00.000Z')?.toISOString(),
		'2026-12-13T18:00:00.000Z'
	);
	assert.equal(
		parseIsoDateTime('2026-12-13T19:00+01:00')?.toISOString(),
		'2026-12-13T18:00:00.000Z'
	);
	assert.equal(
		parseIsoDateTime('2026-12-13T13:00-05:00')?.toISOString(),
		'2026-12-13T18:00:00.000Z'
	);
	assert.equal(parseIsoDateTime('2026-12-13T18:00'), null);
	assert.equal(parseIsoDateTime('2026-02-30T12:00:00Z'), null);
	assert.equal(parseIsoDateTime('2026-12-13T12:00:00+25:00'), null);
});

test('parseBroadcastStartDateTime prefers ISO, validates malformed ISO, and falls back to Moscow', () => {
	assert.equal(
		parseBroadcastStartDateTime('2026-12-13T20:00', '2026-12-13T18:00:00.000Z')?.toISOString(),
		'2026-12-13T18:00:00.000Z'
	);
	assert.equal(parseBroadcastStartDateTime('2026-12-13T20:00', 'bad-iso'), null);
	assert.equal(
		parseBroadcastStartDateTime('2026-12-13T19:00+01:00', null)?.toISOString(),
		'2026-12-13T18:00:00.000Z'
	);
	assert.equal(
		parseBroadcastStartDateTime('2026-11-27T22:10', '')?.toISOString(),
		'2026-11-27T19:10:00.000Z'
	);
});

test('formats local display strings and UTC offset labels', () => {
	assert.equal(formatLocalDateTime(null), '—');
	assert.equal(formatLocalDateTime('invalid'), '—');
	assert.match(
		formatLocalDateTime('2026-11-27T19:10:00.000Z', {
			style: 'numeric',
			timeZone: 'Europe/Warsaw'
		}),
		/27\.11\.2026.*20:10/
	);
	assert.match(
		formatLocalDateTime('2026-11-27T19:10:00.000Z', { style: 'long', timeZone: 'Asia/Almaty' }),
		/28.*00:10/
	);
	assert.equal(formatUtcOffsetLabel(0), 'UTC');
	assert.equal(formatUtcOffsetLabel(60), 'UTC+1');
	assert.equal(formatUtcOffsetLabel(180), 'UTC+3');
	assert.equal(formatUtcOffsetLabel(330), 'UTC+5:30');
	assert.equal(formatUtcOffsetLabel(-300), 'UTC-5');
});

test('formatDuration uses hours when needed', () => {
	assert.equal(formatDuration(38), '0:38');
	assert.equal(formatDuration(128), '2:08');
	assert.equal(formatDuration(7680), '2:08:00');
	assert.equal(formatDuration(7718), '2:08:38');
	assert.equal(formatDuration(0), '0:00');
	assert.equal(formatDuration(-1), '0:00');
});
