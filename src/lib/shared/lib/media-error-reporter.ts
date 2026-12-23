import { isKnownMirrorHost } from '$lib/shared/lib/utils/mirror';
import { isClientOffline } from '$lib/shared/lib/device';

export type UnavailableMediaKind = 'image' | 'audio' | 'video' | 'file';

export interface UnavailableMediaReport {
	kind: UnavailableMediaKind;
	originalUrl: string | null | undefined;
	attemptedUrls?: ReadonlyArray<string | null | undefined>;
	reason?: string | null;
	route?: string | null;
}

const KIND_LABELS: Record<UnavailableMediaKind, string> = {
	image: 'изображение',
	audio: 'аудио',
	video: 'видео',
	file: 'файл'
};

const MAX_REPORTS_PER_SESSION = 25;
const reportedMediaKeys = new Set<string>();

/**
 * Checks whether a failing URL belongs to our app or configured media mirrors
 * (ignoring `data:`, `blob:`, and unrelated third-party URLs like external avatars).
 */
export function isReportableMediaUrl(
	rawUrl: string | null | undefined,
	currentOrigin?: string | null
): boolean {
	if (typeof rawUrl !== 'string') return false;
	const trimmed = rawUrl.trim();
	if (!trimmed) return false;
	if (/^(?:data|blob|javascript|about):/i.test(trimmed)) return false;
	if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;

	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
		if (currentOrigin && parsed.origin === currentOrigin) return true;
		return isKnownMirrorHost(parsed.hostname);
	} catch {
		return false;
	}
}

/**
 * Normalizes a reportable media URL for aggregation:
 * same-origin URLs are stored as path+search (e.g. `/api/media/...`), while
 * mirror CDN URLs retain their full origin so admins see the failing host.
 */
export function normalizeReportedMediaUrl(rawUrl: string, currentOrigin?: string | null): string {
	const trimmed = rawUrl.trim();
	if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
	try {
		const parsed = new URL(trimmed);
		if (currentOrigin && parsed.origin === currentOrigin) {
			return `${parsed.pathname}${parsed.search}`;
		}
		return parsed.toString();
	} catch {
		return trimmed;
	}
}

export function resetReportedMediaCacheForTests(): void {
	reportedMediaKeys.clear();
}

export function reportUnavailableMedia(
	report: UnavailableMediaReport,
	deps?: {
		fetchImpl?: typeof fetch;
		origin?: string;
		pathname?: string;
		offline?: boolean;
	}
): boolean {
	const offline = deps?.offline ?? (typeof window === 'undefined' || isClientOffline());
	if (offline) return false;

	const currentOrigin =
		deps?.origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
	const currentPath =
		deps?.pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');

	const rawCandidates = (report.attemptedUrls ?? [])
		.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
		.map((u) => u.trim());

	const rawPrimary =
		typeof report.originalUrl === 'string' && report.originalUrl.trim()
			? report.originalUrl.trim()
			: (rawCandidates[0] ?? '');

	if (!rawPrimary) return false;

	const reportable =
		isReportableMediaUrl(rawPrimary, currentOrigin) ||
		rawCandidates.some((candidate) => isReportableMediaUrl(candidate, currentOrigin));
	if (!reportable) return false;

	const normalizedUrl = normalizeReportedMediaUrl(rawPrimary, currentOrigin).slice(0, 1024);
	const dedupKey = `${report.kind}|${normalizedUrl}`;
	if (reportedMediaKeys.has(dedupKey) || reportedMediaKeys.size >= MAX_REPORTS_PER_SESSION) {
		return false;
	}

	const uniqueAttempts = [...new Set(rawCandidates.length > 0 ? rawCandidates : [rawPrimary])];
	const detailLines = [
		`Тип: ${KIND_LABELS[report.kind]}`,
		`Проверенные адреса (${uniqueAttempts.length}):`,
		...uniqueAttempts.map((u) => `- ${u}`)
	];
	if (report.reason?.trim()) {
		detailLines.push(`Причина: ${report.reason.trim()}`);
	}

	const body = JSON.stringify({
		source: 'media',
		level: 'error',
		method: report.kind.toUpperCase(),
		message: `Недоступен файл (${KIND_LABELS[report.kind]}): ${normalizedUrl}`.slice(0, 1500),
		url: normalizedUrl,
		route: (report.route ?? currentPath).slice(0, 255),
		stack: detailLines.join('\n').slice(0, 4000)
	});

	const fetchFn = deps?.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
	if (!fetchFn) return false;
	reportedMediaKeys.add(dedupKey);

	const request = fetchFn('/api/client-errors', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body,
		keepalive: true
	});
	void request.then(
		(response) => {
			// A transient failure must not permanently suppress the report: release
			// the dedup reservation so a later failure of the same URL can retry.
			if (!response?.ok && (response.status === 429 || response.status >= 500)) {
				reportedMediaKeys.delete(dedupKey);
			}
		},
		() => {
			reportedMediaKeys.delete(dedupKey);
		}
	);

	return true;
}
