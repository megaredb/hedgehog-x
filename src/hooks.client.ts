import type { HandleClientError } from '@sveltejs/kit';

const reportedFingerprints = new Set<string>();
const MAX_REPORTED_PER_SESSION = 25;

function isClientOffline(): boolean {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
	try {
		return (
			typeof localStorage !== 'undefined' && localStorage.getItem('hedgehog:force-offline') === '1'
		);
	} catch {
		return false;
	}
}

function reportClientError(payload: {
	message: string;
	stack?: string | null;
	route?: string | null;
	url?: string | null;
	status?: number | null;
}): void {
	if (typeof window === 'undefined' || !payload.message.trim() || isClientOffline()) return;
	const key = `${payload.route ?? ''}|${payload.status ?? ''}|${payload.message.slice(0, 120)}`;
	if (reportedFingerprints.has(key) || reportedFingerprints.size >= MAX_REPORTED_PER_SESSION) {
		return;
	}
	reportedFingerprints.add(key);

	const body = JSON.stringify({
		message: payload.message.slice(0, 1500),
		stack: payload.stack ? payload.stack.slice(0, 4000) : null,
		route: payload.route ?? window.location.pathname,
		url: payload.url ?? `${window.location.pathname}${window.location.search}`,
		status: payload.status ?? null
	});

	void fetch('/api/client-errors', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body,
		keepalive: true
	}).catch(() => {});
}

if (typeof window !== 'undefined') {
	window.addEventListener('error', (event) => {
		const err = event.error instanceof Error ? event.error : null;
		const message = err?.message || event.message || 'Unhandled window error';
		reportClientError({
			message,
			stack:
				err?.stack ?? (event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : null),
			route: window.location.pathname
		});
	});

	window.addEventListener('unhandledrejection', (event) => {
		const reason = event.reason;
		const message =
			reason instanceof Error
				? reason.message
				: typeof reason === 'string'
					? reason
					: 'Unhandled promise rejection';
		const stack = reason instanceof Error ? reason.stack : null;
		reportClientError({
			message,
			stack,
			route: window.location.pathname
		});
	});
}

export const handleError: HandleClientError = ({ error, event, status, message }) => {
	if (isClientOffline()) {
		return {
			message: 'Эта страница ещё не загружена для работы без сети.',
			offline: true
		};
	}

	const err = error instanceof Error ? error : null;
	reportClientError({
		message: err?.message || message || 'Client navigation error',
		stack: err?.stack ?? null,
		route: event.route?.id ?? event.url?.pathname ?? null,
		url: event.url ? `${event.url.pathname}${event.url.search}` : null,
		status
	});

	return {
		message: 'Произошла непредвиденная ошибка'
	};
};
