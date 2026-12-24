import { pageTitle, strings } from '$lib/shared/constants';
import { OFFLINE_DATA_ERROR_MESSAGE } from '$lib/shared/lib/page-cache';

export type RouteErrorKind = 'offline' | 'not-found' | 'generic';

export interface RouteErrorInput {
	status: number;
	message?: string | null;
	offline?: boolean | null;
	/** `browser` from `$app/environment`. */
	browser: boolean;
	/** `navigator.onLine` in the browser; `true` on the server. */
	online: boolean;
	/** `forceOffline.enabled`; only ever true in the browser. */
	forceOffline: boolean;
}

export interface RouteErrorView {
	kind: RouteErrorKind;
	badge: string;
	heading: string;
	description: string;
	documentTitle: string;
}

const NOT_FOUND_MESSAGE_ALIASES = new Set([
	'Not Found',
	strings.errors.notFoundTitle,
	'Внутренняя ошибка сервера'
]);

/**
 * An offline page-cache miss is flagged by the loader, by its message, or by a
 * 503 seen while the browser is offline or forced-offline.
 */
export function isOfflineRouteError(input: RouteErrorInput): boolean {
	return (
		Boolean(input.offline) ||
		input.message === OFFLINE_DATA_ERROR_MESSAGE ||
		(input.status === 503 && input.browser && (!input.online || input.forceOffline))
	);
}

export function routeErrorKind(input: RouteErrorInput): RouteErrorKind {
	if (isOfflineRouteError(input)) return 'offline';
	if (input.status === 404) return 'not-found';
	return 'generic';
}

export function routeErrorDescription(
	input: RouteErrorInput,
	kind: RouteErrorKind = routeErrorKind(input)
): string {
	if (kind === 'offline') return strings.errors.offlineDescription;
	const message = input.message;
	if (kind === 'not-found') {
		if (!message || NOT_FOUND_MESSAGE_ALIASES.has(message))
			return strings.errors.notFoundDescription;
		return message;
	}
	return message ?? strings.errors.genericDescription;
}

/** Complete, render-ready view model for the root error page. */
export function resolveRouteError(input: RouteErrorInput): RouteErrorView {
	const kind = routeErrorKind(input);
	const heading =
		kind === 'offline'
			? strings.errors.offlineTitle
			: kind === 'not-found'
				? strings.errors.notFoundTitle
				: strings.errors.genericTitle;
	return {
		kind,
		badge:
			kind === 'offline'
				? strings.errors.offlineBadge
				: `${strings.errors.codePrefix} ${input.status}`,
		heading,
		description: routeErrorDescription(input, kind),
		documentTitle: pageTitle(
			kind === 'offline'
				? strings.errors.offlineTitle
				: kind === 'not-found'
					? strings.errors.notFoundTitle
					: String(input.status)
		)
	};
}
