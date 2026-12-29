import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSyncIdentityTracker } from '$lib/features/services/syncEngine';

test('delayed response for user A is fenced after the session switches to B', async () => {
	const tracker = createSyncIdentityTracker('user-A');
	const inFlightA = tracker.capture();
	let resolveResponseA!: (payloadUserId: string) => void;
	const responseA = new Promise<string>((resolve) => {
		resolveResponseA = resolve;
	});
	// This is the guard syncService runs before hydrate/setSyncOwner.
	const applyA = responseA.then((payloadUserId) =>
		tracker.isCurrent(inFlightA, payloadUserId) ? 'applied' : 'dropped'
	);

	// A's response is still in flight when the signed-in user becomes B.
	assert.equal(tracker.set('user-B'), true);
	assert.equal(tracker.epoch, 1);
	resolveResponseA('user-A');
	// The late response must not hydrate A's rows or rewrite syncOwner.
	assert.equal(await applyA, 'dropped');

	const inFlightB = tracker.capture();
	assert.equal(tracker.isCurrent(inFlightB, 'user-B'), true);
	// A payload whose userId differs from the current session is rejected.
	assert.equal(tracker.isCurrent(inFlightB, 'user-A'), false);

	// Re-reporting the same identity does not invalidate the current run.
	assert.equal(tracker.set('user-B'), false);
	assert.equal(tracker.epoch, 1);
	assert.equal(tracker.isCurrent(inFlightB, 'user-B'), true);
});

test('logout and A→B→A transitions invalidate older snapshots via epoch', () => {
	const tracker = createSyncIdentityTracker('user-A');
	const firstA = tracker.capture();
	tracker.set(null);
	assert.equal(tracker.isCurrent(firstA), false);
	assert.equal(tracker.isCurrent(firstA, 'user-A'), false);
	const guest = tracker.capture();
	assert.equal(tracker.isCurrent(guest), true);
	// A fresh guest sync may receive an authenticated server payload (guest
	// adoption); the epoch change already fenced the earlier A response.
	assert.equal(tracker.isCurrent(guest, 'user-A'), true);
	tracker.set('user-B');
	const b = tracker.capture();
	assert.equal(tracker.isCurrent(b, 'user-B'), true);
	tracker.set('user-A');
	// Back to A, but this is a new epoch: the original A response is stale.
	assert.equal(tracker.isCurrent(firstA, 'user-A'), false);
	assert.equal(tracker.isCurrent(b, 'user-B'), false);
	assert.equal(tracker.isCurrent(tracker.capture(), 'user-A'), true);
});

test('a snapshot taken before the session resolves is only valid until the epoch changes', () => {
	const tracker = createSyncIdentityTracker();
	const unresolved = tracker.capture();
	assert.equal(tracker.isCurrent(unresolved, 'user-A'), true);
	assert.equal(tracker.set('user-A'), true);
	assert.equal(tracker.isCurrent(unresolved, 'user-A'), false);
});

test('session resolving from unknown to guest does not invalidate an in-flight guest sync', () => {
	const tracker = createSyncIdentityTracker();
	const unresolved = tracker.capture();
	assert.equal(tracker.set(null), false);
	assert.equal(tracker.userId, null);
	assert.equal(tracker.isCurrent(unresolved, 'user-A'), true);
});
