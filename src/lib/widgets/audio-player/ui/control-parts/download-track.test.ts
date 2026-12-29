import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '$lib/entities/audio';
import { downloadChapterFromTrack, downloadVersionFromTrack } from './download-track';

const track: Track = {
	id: 'ch-1',
	volumeId: 'vol-1',
	title: 'Глава 1. Ночь',
	url: '/audio/ch-1.mp3',
	duration: 600,
	versionId: 'anna'
};

describe('audio player download track helpers', () => {
	it('builds the offline-chapter fallback from the current track', () => {
		assert.deepEqual(downloadChapterFromTrack(track), {
			id: 'ch-1',
			volumeId: 'vol-1',
			chapterNumber: 0,
			title: 'Глава 1. Ночь',
			audioUrl: '/audio/ch-1.mp3',
			durationSeconds: 600,
			likesCount: 0
		});
	});

	it('fills the fallback defaults for a sparse track', () => {
		assert.deepEqual(downloadChapterFromTrack({ id: 42, url: '/audio/42.mp3' }), {
			id: '42',
			volumeId: '',
			chapterNumber: 0,
			title: '',
			audioUrl: '/audio/42.mp3',
			durationSeconds: 0,
			likesCount: 0
		});
	});

	it('returns a named audio version and skips the default one', () => {
		assert.deepEqual(downloadVersionFromTrack(track), {
			versionId: 'anna',
			title: 'Глава 1. Ночь',
			audioUrl: '/audio/ch-1.mp3',
			durationSeconds: 600
		});
		assert.equal(downloadVersionFromTrack({ ...track, versionId: 'default' }), undefined);
		assert.equal(downloadVersionFromTrack({ ...track, versionId: '' }), undefined);
		assert.equal(downloadVersionFromTrack({ ...track, versionId: undefined }), undefined);
		assert.equal(downloadVersionFromTrack(null), undefined);
		assert.equal(downloadVersionFromTrack(undefined), undefined);
	});

	it('fills the version defaults when title and duration are absent', () => {
		assert.deepEqual(downloadVersionFromTrack({ url: '/audio/v.mp3', versionId: 'anna' }), {
			versionId: 'anna',
			title: '',
			audioUrl: '/audio/v.mp3',
			durationSeconds: 0
		});
	});
});
