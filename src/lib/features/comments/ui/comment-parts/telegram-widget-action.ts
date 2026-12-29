import type { Action } from 'svelte/action';
import {
	TELEGRAM_WIDGET_SRC,
	TELEGRAM_WIDGET_TIMEOUT_MS,
	telegramWidgetAttributes,
	type TelegramWidgetStatus
} from './telegramComments';

export interface TelegramWidgetParams {
	discussion: string | null;
	dark: boolean;
	nonce: number;
	onContentResize?: () => void;
	onStatusChange?: (status: TelegramWidgetStatus) => void;
}

interface TelegramWidgetKey {
	discussion: string | null;
	dark: boolean;
	nonce: number;
}

/**
 * Mounts the official Telegram comments widget once per (discussion, theme, nonce)
 * and reports loading/ready/error through callbacks. All DOM work stays inside the
 * action, so the module is SSR-safe.
 */
export const telegramWidget: Action<HTMLElement, TelegramWidgetParams> = (node, params) => {
	let current: TelegramWidgetKey | null = null;
	let timeoutId: ReturnType<typeof setTimeout> | null = null;
	let observer: MutationObserver | null = null;
	let resizeObserver: ResizeObserver | null = null;
	let onContentResize = params.onContentResize;
	let onStatusChange = params.onStatusChange;

	function clearWatchers() {
		if (timeoutId !== null) {
			clearTimeout(timeoutId);
			timeoutId = null;
		}
		observer?.disconnect();
		observer = null;
	}

	function notifyResize() {
		onContentResize?.();
	}

	function setStatus(status: TelegramWidgetStatus) {
		onStatusChange?.(status);
	}

	if (typeof ResizeObserver !== 'undefined') {
		resizeObserver = new ResizeObserver(() => {
			notifyResize();
		});
		resizeObserver.observe(node);
	}

	function renderWidget(p: TelegramWidgetParams) {
		onContentResize = p.onContentResize;
		onStatusChange = p.onStatusChange;
		if (
			current &&
			current.discussion === p.discussion &&
			current.dark === p.dark &&
			current.nonce === p.nonce
		) {
			return;
		}
		current = { discussion: p.discussion, dark: p.dark, nonce: p.nonce };
		clearWatchers();
		node.replaceChildren();
		if (!p.discussion) {
			setStatus('ready');
			return;
		}

		setStatus('loading');
		let settled = false;

		const markReady = () => {
			if (settled) return;
			settled = true;
			clearWatchers();
			setStatus('ready');
			requestAnimationFrame(notifyResize);
		};

		const markError = () => {
			if (settled) return;
			settled = true;
			clearWatchers();
			setStatus('error');
		};

		observer = new MutationObserver(() => {
			const iframe = node.querySelector('iframe');
			if (!iframe) return;
			resizeObserver?.observe(iframe);
			iframe.addEventListener('load', markReady, { once: true });
			// If Telegram already injected and laid out the iframe synchronously
			if (iframe.contentWindow) {
				setTimeout(() => {
					if (!settled) markReady();
				}, 300);
			}
		});
		observer.observe(node, { childList: true, subtree: true });

		timeoutId = setTimeout(() => {
			const iframe = node.querySelector('iframe');
			if (iframe) {
				markReady();
			} else {
				markError();
			}
		}, TELEGRAM_WIDGET_TIMEOUT_MS);

		const script = document.createElement('script');
		script.async = true;
		script.src = TELEGRAM_WIDGET_SRC;
		for (const [name, value] of Object.entries(telegramWidgetAttributes(p.discussion, p.dark))) {
			script.setAttribute(name, value);
		}
		script.onerror = markError;
		node.appendChild(script);
	}

	renderWidget(params);

	return {
		update(newParams) {
			renderWidget(newParams);
		},
		destroy() {
			clearWatchers();
			resizeObserver?.disconnect();
			resizeObserver = null;
			node.replaceChildren();
		}
	};
};
