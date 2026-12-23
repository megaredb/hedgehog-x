import test from 'node:test';
import assert from 'node:assert/strict';
import { isHttpError } from '@sveltejs/kit';
import {
	assertVolumeVisible,
	canViewVolume,
	filterVisibleVolumes
} from '$lib/server/volume-visibility';

test('published volumes are visible to guests and users', () => {
	for (const viewer of [null, undefined, { role: 'user' }]) {
		assert.equal(canViewVolume(viewer, { published: true }), true);
	}
});

test('draft volumes are hidden from guests and users', () => {
	for (const viewer of [null, undefined, { role: 'user' }]) {
		assert.equal(canViewVolume(viewer, { published: false }), false);
		assert.throws(
			() => assertVolumeVisible(viewer, { published: false }),
			(error: unknown) => isHttpError(error, 404)
		);
	}
});

test('admins and authors can preview draft volumes', () => {
	for (const viewer of [{ role: 'admin' }, { role: 'author' }]) {
		assert.equal(canViewVolume(viewer, { published: false }), true);
		assert.doesNotThrow(() => assertVolumeVisible(viewer, { published: false }));
	}
});

test('filterVisibleVolumes keeps only published volumes for regular users', () => {
	const volumes = [
		{ id: 'v1', published: true },
		{ id: 'v2', published: false },
		{ id: 'v3', published: true }
	];
	assert.deepEqual(
		filterVisibleVolumes({ role: 'user' }, volumes).map((volume) => volume.id),
		['v1', 'v3']
	);
	assert.deepEqual(
		filterVisibleVolumes({ role: 'admin' }, volumes).map((volume) => volume.id),
		['v1', 'v2', 'v3']
	);
	assert.deepEqual(filterVisibleVolumes(null, []), []);
});
