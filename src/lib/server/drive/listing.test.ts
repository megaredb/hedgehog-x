import test from 'node:test';
import assert from 'node:assert/strict';
import {
	decodeDriveStringLiteral,
	extractDriveFolderListing,
	fetchDriveFolderListing,
	parseDriveListingData,
	DRIVE_FOLDER_MIME
} from '$lib/server/drive/listing';

const FOLDER_ID = '1Q0ucOqPCtZ3_6tXWGa3_aikbxwTZe4ym';
const FILE_ID = '1IrRigyxx_bd9LsuDL8ideiNyvRWuOwJB';
const SUB_ID = '1IuEQF3_U781e99QBSyLyyGCWCx2QQHl5';

function jsStringLiteral(value: string): string {
	return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
}

function makeRow(
	id: string,
	name: string,
	mime: string,
	size: string | null,
	modified: number | null
): unknown[] {
	const row = Array<unknown>(14).fill(null);
	row[0] = id;
	row[1] = [FOLDER_ID];
	row[2] = name;
	row[3] = mime;
	row[10] = modified;
	row[13] = size;
	return row;
}

test('decodes Drive JS string literal escapes', () => {
	assert.equal(decodeDriveStringLiteral("'\\x5b\\x5d'"), '[]');
	assert.equal(decodeDriveStringLiteral("'\\x22\\x5b\\x5d'"), '"[]');
	assert.equal(decodeDriveStringLiteral("'\\u0422\\u043e\\u043c'"), 'Том');
	assert.equal(decodeDriveStringLiteral("'a\\'b\\\\c'"), "a'b\\c");
	assert.equal(decodeDriveStringLiteral('"plain"'), 'plain');
	assert.equal(decodeDriveStringLiteral("'broken"), null);
});

test('extracts files, folders, sizes and modified time from _DRIVE_ivd', () => {
	const data = [
		[
			makeRow(SUB_ID, 'Том 2. Тёмный воин', DRIVE_FOLDER_MIME, null, 1700000000000),
			makeRow(FILE_ID, '1. Повелитель. Том 2. Пролог.mp3', 'audio/mpeg', '13338776', 1700000001000),
			makeRow('bad id with spaces', 'skip me', 'audio/mpeg', '10', 1700000002000)
		],
		null
	];
	const html =
		"<html><head><title>Титул &amp; тест – Google Drive</title></head><body><script>window['_DRIVE_ivd'] = " +
		jsStringLiteral(JSON.stringify(data)) +
		';</script></body></html>';
	const listing = extractDriveFolderListing(html, FOLDER_ID);
	assert.equal(listing.id, FOLDER_ID);
	assert.equal(listing.name, 'Титул & тест');
	assert.equal(listing.truncated, false);
	assert.equal(listing.folders.length, 1);
	assert.equal(listing.folders[0]?.id, SUB_ID);
	assert.equal(listing.folders[0]?.isFolder, true);
	assert.equal(listing.folders[0]?.size, null);
	assert.equal(listing.files.length, 1);
	assert.deepEqual(listing.files[0], {
		id: FILE_ID,
		name: '1. Повелитель. Том 2. Пролог.mp3',
		mimeType: 'audio/mpeg',
		size: 13338776,
		modifiedAt: '2023-11-14T22:13:21.000Z',
		isFolder: false
	});
});

test('marks listings with 50 rows as truncated', () => {
	const rows = Array.from({ length: 50 }, (_, index) =>
		makeRow(
			'f'.repeat(20) + index.toString().padStart(4, '0'),
			index + '.mp3',
			'audio/mpeg',
			'10',
			1700000000000
		)
	);
	const parsed = parseDriveListingData([rows]);
	assert.equal(parsed.files.length, 50);
	assert.equal(parsed.truncated, true);
});

test('throws when the listing marker is missing', () => {
	assert.throws(
		() => extractDriveFolderListing('<html></html>', FOLDER_ID),
		/не найден список файлов/
	);
});

test('fetches the listing from the fixed Drive folder URL', async () => {
	const data = [[makeRow(FILE_ID, '1.mp3', 'audio/mpeg', '10', 1700000000000)]];
	const html =
		"<html><title>Папка – Google Drive</title><script>window['_DRIVE_ivd'] = " +
		jsStringLiteral(JSON.stringify(data)) +
		';</script></html>';
	let requestedUrl = '';
	const listing = await fetchDriveFolderListing(FOLDER_ID, async (input) => {
		requestedUrl = String(input);
		return new Response(html, {
			status: 200,
			headers: { 'content-type': 'text/html; charset=utf-8' }
		});
	});
	assert.ok(requestedUrl.startsWith('https://drive.google.com/drive/folders/' + FOLDER_ID));
	assert.equal(listing.files.length, 1);
	assert.equal(listing.name, 'Папка');
});

test('rejects redirects to non-allowlisted hosts (SSRF guard)', async () => {
	await assert.rejects(
		() =>
			fetchDriveFolderListing(
				FOLDER_ID,
				async () =>
					new Response(null, {
						status: 302,
						headers: { location: 'https://169.254.169.254/latest/meta-data/' }
					})
			),
		/неразрешённому адресу Google Drive/
	);
});
