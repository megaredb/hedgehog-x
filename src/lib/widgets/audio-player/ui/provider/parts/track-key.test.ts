import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrackKey } from './track-key';

describe('buildTrackKey', () => {
	it('returns null without a track', () => {
		assert.equal(buildTrackKey(null), null);
		assert.equal(buildTrackKey(undefined), null);
	});

	it('defaults version and broadcast for a plain track', () => {
		assert.equal(buildTrackKey({ id: 'chapter-1', url: '/a.mp3' }), 'chapter-1::default::');
		assert.equal(buildTrackKey({ url: '/a.mp3' }), '::default::');
	});

	it('keeps version, broadcast and clip preview in the identity', () => {
		assert.equal(
			buildTrackKey({ id: 'chapter-1', url: '/a.mp3', versionId: 'old' }),
			'chapter-1::old::'
		);
		assert.equal(
			buildTrackKey({ id: 'chapter-1', url: '/a.mp3', broadcastId: 'b-7' }),
			'chapter-1::default::b-7'
		);
		assert.equal(
			buildTrackKey({
				id: 'chapter-1',
				url: '/a.mp3',
				clipPreview: true,
				clipStart: 10,
				clipEnd: 20
			}),
			'chapter-1::default::::clip:10:20'
		);
	});

	it('ignores clip bounds unless this is a clip preview', () => {
		assert.equal(
			buildTrackKey({ id: 'chapter-1', url: '/a.mp3', clipStart: 1, clipEnd: 2 }),
			buildTrackKey({ id: 'chapter-1', url: '/a.mp3' })
		);
	});
});
