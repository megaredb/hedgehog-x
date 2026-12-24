export interface YandexRtbWindow {
	yaContextCb?: Array<() => void>;
	Ya?: { Context?: { AdvManager?: { render: (config: Record<string, unknown>) => void } } };
}

export interface YandexRtbDocument {
	querySelector(selector: string): unknown;
	createElement(tagName: 'script'): HTMLScriptElement;
	head: { appendChild(node: HTMLScriptElement): unknown };
}

export const YANDEX_RTB_SCRIPT_SRC = 'https://yandex.ru/ads/system/context.js';

/**
 * Queues the RTB render into the global Yandex context callback and loads
 * context.js once. The script tag is reused; every call queues one render so a
 * slot recreated after a schedule window gets rendered again.
 */
export function scheduleYandexRtb(
	win: YandexRtbWindow,
	doc: YandexRtbDocument,
	blockId: string,
	containerId: string
): void {
	win.yaContextCb = win.yaContextCb ?? [];
	win.yaContextCb.push(() => {
		win.Ya?.Context?.AdvManager?.render({ blockId, renderTo: containerId });
	});

	if (doc.querySelector('script[data-yandex-rtb]')) return;
	const script = doc.createElement('script');
	script.src = YANDEX_RTB_SCRIPT_SRC;
	script.async = true;
	script.dataset.yandexRtb = '1';
	doc.head.appendChild(script);
}
