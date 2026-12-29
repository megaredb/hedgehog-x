import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import {
	COVER_ACCEPT_ATTR,
	validateCoverFile
} from '$lib/features/broadcasts/ui/list-parts/cover-file';

describe('cover file validation', () => {
	it('accepts the supported image types within the size limit', () => {
		for (const type of ['image/png', 'image/jpeg', 'image/webp', 'image/gif']) {
			assert.equal(validateCoverFile({ type, size: 1024 }, 2048), null);
		}
		assert.equal(COVER_ACCEPT_ATTR, 'image/png,image/jpeg,image/webp,image/gif');
	});

	it('rejects unsupported types before checking the size', () => {
		assert.equal(
			validateCoverFile({ type: 'image/svg+xml', size: 99999999 }, 10),
			strings.broadcasts.coverSupportedFormats
		);
	});

	it('rejects files over maxBytes with the megabyte message', () => {
		assert.equal(
			validateCoverFile({ type: 'image/png', size: 2 * 1024 * 1024 }, 1024 * 1024),
			strings.broadcasts.coverTooLarge(1)
		);
		assert.equal(validateCoverFile({ type: 'image/png', size: 1024 }, 1024), null);
	});
});
