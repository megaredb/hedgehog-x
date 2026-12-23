import test from 'node:test';
import assert from 'node:assert/strict';
import { isDriveAudioFile, suggestDriveChapter } from '$lib/entities/drive/mapping';

test('extracts chapter number and cleaned title from Overlord file names', () => {
	assert.deepEqual(suggestDriveChapter('1. Повелитель. Том 2. Пролог.mp3'), {
		chapterNumber: 1,
		title: 'Пролог'
	});
	assert.deepEqual(
		suggestDriveChapter('2. Повелитель. Том 2. Глава 1. Два искателя приключений.mp3'),
		{ chapterNumber: 2, title: 'Глава 1. Два искателя приключений' }
	);
});

test('extracts chapter number from Mushoku file names and extras', () => {
	assert.deepEqual(suggestDriveChapter('1. Реинкарнация безработного. Том 1. Глава 0.mp3'), {
		chapterNumber: 1,
		title: 'Глава 0'
	});
	assert.deepEqual(suggestDriveChapter('27. Дополнительные истории. Аиша.mp3'), {
		chapterNumber: 27,
		title: 'Аиша'
	});
	assert.deepEqual(
		suggestDriveChapter(
			'8. Реинкарнация безработного. Бонусные истории. Том 6. О путешествии Аиши.mp3'
		),
		{ chapterNumber: 8, title: 'О путешествии Аиши' }
	);
});

test('falls back to «Глава N» for Dark Star file names without a leading ordinal', () => {
	assert.deepEqual(suggestDriveChapter('Тёмная звезда. Глава 3. Конфликт.mp3'), {
		chapterNumber: 3,
		title: 'Глава 3. Конфликт'
	});
});

test('returns null number when the file name has no recognizable chapter number', () => {
	assert.deepEqual(suggestDriveChapter('intro.mp3'), { chapterNumber: null, title: 'intro' });
});

test('only audio/mpeg .mp3 files are import candidates', () => {
	assert.equal(isDriveAudioFile({ name: 'book.mp3', mimeType: 'audio/mpeg' }), true);
	assert.equal(isDriveAudioFile({ name: 'book.MP3', mimeType: 'audio/mpeg' }), true);
	assert.equal(isDriveAudioFile({ name: 'book.m4a', mimeType: 'audio/mpeg' }), false);
	assert.equal(isDriveAudioFile({ name: 'book.mp3', mimeType: 'application/pdf' }), false);
});
