import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	publishPreferencesPatch,
	setPreferencesPatchSink,
	type PreferencesPatchOptions
} from '$lib/shared/lib/preferencesBridge';
import {
	requestBookDetailsSync,
	setBookDetailsSyncHandler
} from '$lib/shared/lib/bookDetailsBridge';
import type { UserPreferencesPatch } from '$lib/shared/settings/preferences';

const flushMicrotasks = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('preferencesBridge', () => {
	it('delivers published patches with options to the registered sink', async () => {
		const received: Array<{ patch: UserPreferencesPatch; options?: PreferencesPatchOptions }> = [];
		setPreferencesPatchSink((patch, options) => {
			received.push({ patch, options });
		});
		try {
			publishPreferencesPatch({ theme: 'dark' });
			publishPreferencesPatch({ volume: 0.5 }, { tier: 'playback' });
			await flushMicrotasks();
			assert.deepEqual(received, [
				{ patch: { theme: 'dark' }, options: undefined },
				{ patch: { volume: 0.5 }, options: { tier: 'playback' } }
			]);
		} finally {
			setPreferencesPatchSink(null);
		}
	});

	it('queues patches until a sink registers and then flushes them in order', async () => {
		setPreferencesPatchSink(null);
		publishPreferencesPatch({ seekStep: 15 });
		publishPreferencesPatch({ autoAdvance: true });
		const received: UserPreferencesPatch[] = [];
		setPreferencesPatchSink((patch) => {
			received.push(patch);
		});
		try {
			await flushMicrotasks();
			assert.deepEqual(received, [{ seekStep: 15 }, { autoAdvance: true }]);
		} finally {
			setPreferencesPatchSink(null);
		}
	});
});

describe('bookDetailsBridge', () => {
	it('calls the registered sync handler and ignores failures', async () => {
		const requested: string[] = [];
		setBookDetailsSyncHandler(async (bookId) => {
			requested.push(bookId);
		});
		try {
			await requestBookDetailsSync('book-1');
			assert.deepEqual(requested, ['book-1']);
			setBookDetailsSyncHandler(async () => {
				throw new Error('offline');
			});
			await requestBookDetailsSync('book-2');
		} finally {
			setBookDetailsSyncHandler(null);
		}
	});

	it('is a no-op when no handler is registered', async () => {
		setBookDetailsSyncHandler(null);
		await requestBookDetailsSync('book-1');
	});
});
