import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import { MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS } from '$lib/entities/broadcast';
import {
	buildCoverGalleryOptions,
	validateBroadcastForm
} from '$lib/features/broadcasts/ui/list-parts/broadcast-form';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const futureIso = (ms: number) => new Date(Date.now() + ms).toISOString();

describe('broadcast form validation', () => {
	it('returns the schedule error for a past start', () => {
		const error = validateBroadcastForm(
			{ scheduledStartAt: '', scheduledStartAtIso: futureIso(-HOUR) },
			[{ available: true }]
		);
		assert.ok(error);
	});

	it('returns the schedule error beyond the allowed horizon', () => {
		const error = validateBroadcastForm(
			{
				scheduledStartAt: '',
				scheduledStartAtIso: futureIso((MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS + 1) * DAY)
			},
			[{ available: true }]
		);
		assert.ok(error);
	});

	it('rejects empty and unavailable programs for a valid start', () => {
		const schedule = { scheduledStartAt: '', scheduledStartAtIso: futureIso(HOUR) };
		assert.equal(validateBroadcastForm(schedule, []), strings.broadcasts.programEmptyError);
		assert.equal(
			validateBroadcastForm(schedule, [{ available: true }, { available: false }]),
			strings.broadcasts.programUnavailableError
		);
	});

	it('accepts an available program and a valid future start', () => {
		assert.equal(
			validateBroadcastForm({ scheduledStartAt: '', scheduledStartAtIso: futureIso(HOUR) }, [
				{ available: true }
			]),
			null
		);
	});
});

describe('cover gallery options', () => {
	it('prepends the current cover only when the server list does not contain it', () => {
		const options = [{ url: '/a.webp', label: 'A' }];
		const unchanged = buildCoverGalleryOptions(options, '/a.webp', 'Текущая');
		assert.deepEqual(unchanged, [{ url: '/a.webp', label: 'A' }]);
		assert.notEqual(unchanged[0], options[0]);
		assert.deepEqual(buildCoverGalleryOptions(options, '/b.webp', 'Текущая'), [
			{ url: '/b.webp', label: 'Текущая' },
			{ url: '/a.webp', label: 'A' }
		]);
		assert.deepEqual(buildCoverGalleryOptions(options, null, 'Текущая'), options);
	});
});
