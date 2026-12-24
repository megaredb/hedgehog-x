import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	isStandaloneReplayDownload,
	replayOfflineActions
} from '$lib/features/broadcasts/ui/list-parts/replay-offline-actions';

const base = { stale: false, hasDownload: true, hasSnapshot: false, showActions: true };

describe('replay offline action sets', () => {
	it('queued: cancel plus delete only when a download exists', () => {
		assert.deepEqual(replayOfflineActions({ ...base, status: 'queued' }), ['cancel', 'delete']);
		assert.deepEqual(replayOfflineActions({ ...base, status: 'queued', hasDownload: false }), [
			'cancel'
		]);
	});

	it('downloading: cancel and delete', () => {
		assert.deepEqual(replayOfflineActions({ ...base, status: 'downloading' }), [
			'cancel',
			'delete'
		]);
	});

	it('downloaded: update and delete only with a snapshot', () => {
		assert.deepEqual(replayOfflineActions({ ...base, status: 'downloaded', hasSnapshot: true }), [
			'update',
			'delete'
		]);
		assert.deepEqual(replayOfflineActions({ ...base, status: 'downloaded', hasSnapshot: false }), [
			'download',
			'delete'
		]);
	});

	it('error: optional stale update, resume and delete', () => {
		assert.deepEqual(replayOfflineActions({ ...base, status: 'error' }), ['resume', 'delete']);
		assert.deepEqual(replayOfflineActions({ ...base, status: 'error', stale: true }), [
			'update',
			'resume',
			'delete'
		]);
	});

	it('idle: bare download or download plus delete', () => {
		assert.deepEqual(replayOfflineActions({ ...base, status: null, showActions: false }), [
			'download'
		]);
		assert.deepEqual(replayOfflineActions({ ...base, status: null }), ['download', 'delete']);
	});

	it('only the single download button is standalone', () => {
		assert.equal(isStandaloneReplayDownload(['download']), true);
		assert.equal(isStandaloneReplayDownload(['download', 'delete']), false);
		assert.equal(isStandaloneReplayDownload([]), false);
	});
});
