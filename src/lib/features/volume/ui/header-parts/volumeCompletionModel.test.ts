import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import { volumeCompletionCopy, volumeCompletionStatusCopy } from './volumeCompletionModel';

describe('volume completion model', () => {
	it('offers the next volume when it exists', () => {
		assert.deepEqual(volumeCompletionCopy({ status: 'completed', volumeNumber: 2 }, true), {
			heading: strings.volume.nextVolume,
			description: strings.volume.nextVolumeDescription(2),
			status: 'released'
		});
	});
	it('explains the finished or ongoing recording when there is no next volume', () => {
		assert.deepEqual(volumeCompletionCopy({ status: 'completed', volumeNumber: 3 }, false), {
			heading: strings.volume.volumeFinishedHeading,
			description: strings.volume.volumeFinishedAll,
			status: 'released'
		});
		assert.deepEqual(volumeCompletionCopy({ status: 'ongoing' }, false), {
			heading: strings.volume.volumeFinishedHeading,
			description: strings.volume.volumeOngoing,
			status: 'recording'
		});
	});
	it('falls back to the generic next-volume description without a number', () => {
		assert.equal(
			volumeCompletionCopy(undefined, true).description,
			strings.volume.nextVolumeDescription(null)
		);
		assert.equal(volumeCompletionCopy(undefined, false).status, 'recording');
	});
	it('maps the status card to the existing released/recording copy', () => {
		assert.deepEqual(volumeCompletionStatusCopy('released'), {
			title: strings.volume.volumeReleasedStatus,
			description: strings.volume.volumeReleasedStatusDesc
		});
		assert.deepEqual(volumeCompletionStatusCopy('recording'), {
			title: strings.volume.volumeRecordingStatus,
			description: strings.volume.volumeRecordingStatusDesc
		});
	});
});
