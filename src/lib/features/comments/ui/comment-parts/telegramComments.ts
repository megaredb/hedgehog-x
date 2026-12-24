export type TelegramWidgetStatus = 'loading' | 'ready' | 'error';
export type TelegramCommentsPhase = 'offline' | 'unlinked' | 'widget';

export interface TelegramCommentsStateInput {
	isOnline: boolean;
	forceOffline: boolean;
	hasDiscussion: boolean;
}

/** Offline wins over an unlinked discussion; an unlinked discussion wins over the widget. */
export function resolveTelegramCommentsPhase(
	input: TelegramCommentsStateInput
): TelegramCommentsPhase {
	if (!input.isOnline || input.forceOffline) return 'offline';
	if (!input.hasDiscussion) return 'unlinked';
	return 'widget';
}

/** Horizontal offset shared by the notice blocks of the edge-to-edge drawer variant. */
export function commentsEdgeMargin(edgeToEdge: boolean): string {
	return edgeToEdge ? 'mx-4 sm:mx-0' : '';
}

/** Horizontal padding for the edge-to-edge direct link row. */
export function commentsEdgePadding(edgeToEdge: boolean): string {
	return edgeToEdge ? 'px-4 sm:px-0' : '';
}

export const TELEGRAM_WIDGET_SRC = 'https://telegram.org/js/telegram-widget.js?22';
export const TELEGRAM_WIDGET_TIMEOUT_MS = 8000;

/** data-* attributes of the official Telegram comments widget script. */
export function telegramWidgetAttributes(
	discussion: string,
	dark: boolean
): Record<string, string> {
	const attributes: Record<string, string> = {
		'data-telegram-discussion': discussion,
		'data-comments-limit': '10',
		'data-color': 'e06437',
		'data-dark-color': 'f07b4f',
		'data-colorful': '1'
	};
	if (dark) attributes['data-dark'] = '1';
	return attributes;
}
