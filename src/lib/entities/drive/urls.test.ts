import test from 'node:test';
import assert from 'node:assert/strict';
import {
	buildDriveDownloadUrl,
	buildDriveFolderPageUrl,
	isAllowedDriveHost,
	parseDriveFolderReference
} from '$lib/entities/drive/urls';

const ID = '1Q0ucOqPCtZ3_6tXWGa3_aikbxwTZe4ym';

test('accepts all supported public folder link shapes', () => {
	assert.equal(parseDriveFolderReference(ID), ID);
	assert.equal(parseDriveFolderReference('https://drive.google.com/drive/folders/' + ID), ID);
	assert.equal(parseDriveFolderReference('https://drive.google.com/drive/u/0/folders/' + ID), ID);
	assert.equal(
		parseDriveFolderReference('https://drive.google.com/drive/folders/' + ID + '/?usp=sharing'),
		ID
	);
});

test('rejects non-Drive hosts, insecure schemes and unsupported paths', () => {
	const bad = [
		'',
		'not-a-link',
		'http://drive.google.com/drive/folders/' + ID,
		'https://drive.google.com.evil.example/drive/folders/' + ID,
		'https://evil.example/drive/folders/' + ID,
		'https://drive.google.com@evil.example/drive/folders/' + ID,
		'https://drive.google.com:444/drive/folders/' + ID,
		'https://drive.google.com/file/d/' + ID + '/view',
		'https://drive.google.com/drive/folders/' + ID + '/extra',
		'https://drive.google.com/drive/folders/short'
	];
	for (const link of bad) {
		assert.equal(parseDriveFolderReference(link), null, link);
	}
	assert.equal(
		parseDriveFolderReference('https://drive.google.com/drive/folders/' + ID + '?usp=sharing&x=1'),
		ID
	);
});

test('builds only fixed allowlisted Drive URLs', () => {
	const folderUrl = new URL(buildDriveFolderPageUrl(ID));
	assert.equal(folderUrl.origin, 'https://drive.google.com');
	assert.equal(folderUrl.pathname, '/drive/folders/' + ID);
	const downloadUrl = new URL(buildDriveDownloadUrl(ID));
	assert.equal(downloadUrl.origin, 'https://drive.usercontent.google.com');
	assert.equal(downloadUrl.searchParams.get('id'), ID);
	assert.equal(downloadUrl.searchParams.get('export'), 'download');
	assert.equal(downloadUrl.searchParams.get('confirm'), 't');
	assert.equal(isAllowedDriveHost('drive.google.com'), true);
	assert.equal(isAllowedDriveHost('drive.usercontent.google.com'), true);
	assert.equal(isAllowedDriveHost('127.0.0.1'), false);
	assert.throws(() => buildDriveDownloadUrl('../../etc/passwd'));
});
