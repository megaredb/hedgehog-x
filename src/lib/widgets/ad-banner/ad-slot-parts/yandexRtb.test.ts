import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	YANDEX_RTB_SCRIPT_SRC,
	scheduleYandexRtb,
	type YandexRtbDocument,
	type YandexRtbWindow
} from '$lib/widgets/ad-banner/ad-slot-parts/yandexRtb';

class FakeScript {
	src = '';
	async = false;
	dataset: Record<string, string> = {};
}

function createFakeDocument() {
	const appended: FakeScript[] = [];
	let current: FakeScript | null = null;

	const doc = {
		querySelector(selector: string) {
			assert.equal(selector, 'script[data-yandex-rtb]');
			return current;
		},
		createElement(tagName: string) {
			assert.equal(tagName, 'script');
			current = new FakeScript();
			return current;
		},
		head: {
			appendChild(node: FakeScript) {
				appended.push(node);
				return node;
			}
		}
	};

	return { doc: doc as unknown as YandexRtbDocument, appended };
}

describe('ads/yandexRtb scheduler', () => {
	it('loads context.js once and queues a render into the container', () => {
		const win: YandexRtbWindow = {};
		const { doc, appended } = createFakeDocument();

		scheduleYandexRtb(win, doc, 'R-A-123456-1', 'yandex_rtb_R-A-123456-1_catalog_top');
		assert.equal(win.yaContextCb?.length, 1);
		assert.equal(appended.length, 1);
		assert.equal(appended[0].src, YANDEX_RTB_SCRIPT_SRC);
		assert.equal(appended[0].async, true);
		assert.deepEqual(appended[0].dataset, { yandexRtb: '1' });

		let rendered: Record<string, unknown> | null = null;
		win.Ya = {
			Context: {
				AdvManager: {
					render: (config) => {
						rendered = config;
					}
				}
			}
		};
		win.yaContextCb?.[0]();
		assert.deepEqual(rendered, {
			blockId: 'R-A-123456-1',
			renderTo: 'yandex_rtb_R-A-123456-1_catalog_top'
		});
	});

	it('reuses the existing script tag and keeps earlier callbacks', () => {
		const previous = () => {};
		const win: YandexRtbWindow = { yaContextCb: [previous] };
		const { doc, appended } = createFakeDocument();

		scheduleYandexRtb(win, doc, 'R-A-1', 'container-1');
		scheduleYandexRtb(win, doc, 'R-A-1', 'container-2');

		assert.equal(appended.length, 1);
		assert.equal(win.yaContextCb?.length, 3);
		assert.equal(win.yaContextCb?.[0], previous);
	});

	it('does not throw when the Yandex manager is not ready yet', () => {
		const win: YandexRtbWindow = {};
		const { doc } = createFakeDocument();
		scheduleYandexRtb(win, doc, 'R-A-1', 'container-1');
		assert.doesNotThrow(() => win.yaContextCb?.[0]());
	});
});
