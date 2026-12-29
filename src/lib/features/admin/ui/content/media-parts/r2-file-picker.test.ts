import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import { r2FilePickerTitle } from './r2-file-picker';

describe('r2FilePickerTitle', () => {
	it('follows the locked type when no explicit title is passed', () => {
		assert.equal(r2FilePickerTitle('all'), 'Выбрать файлы из R2');
		assert.equal(r2FilePickerTitle('image'), adminStrings.r2PickImageTitle);
		assert.equal(r2FilePickerTitle('audio'), adminStrings.r2PickAudioTitle);
		assert.equal(r2FilePickerTitle('video'), adminStrings.r2PickVideoTitle);
		assert.equal(r2FilePickerTitle('document'), adminStrings.r2PickDocumentTitle);
	});

	it('lets an explicit title win and ignores an empty override', () => {
		assert.equal(r2FilePickerTitle('image', 'Стикеры из R2'), 'Стикеры из R2');
		assert.equal(r2FilePickerTitle('audio', ''), adminStrings.r2PickAudioTitle);
		assert.equal(r2FilePickerTitle('all', undefined), 'Выбрать файлы из R2');
	});
});
