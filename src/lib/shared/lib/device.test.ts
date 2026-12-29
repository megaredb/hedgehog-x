import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFileDragEvent } from '$lib/shared/lib/device';

function drag(init: { types?: string[]; files?: number } | null): DragEvent {
	return {
		dataTransfer: init ? { types: init.types ?? [], files: { length: init.files ?? 0 } } : null
	} as unknown as DragEvent;
}

test('isFileDragEvent recognizes file drags and ignores other drags', () => {
	assert.equal(isFileDragEvent(drag(null)), false);
	assert.equal(isFileDragEvent(drag({ types: [] })), false);
	assert.equal(isFileDragEvent(drag({ types: ['text/plain'] })), false);
	assert.equal(isFileDragEvent(drag({ types: ['Files'] })), true);
	assert.equal(isFileDragEvent(drag({ types: ['application/x-moz-file'] })), true);
	assert.equal(isFileDragEvent(drag({ files: 1 })), true);
});
