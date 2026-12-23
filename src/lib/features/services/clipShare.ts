import { resolveClipRangeForBookmark } from '$lib/entities/clip';
import { trackEvent } from '$lib/features/client/analytics';
import { strings } from '$lib/shared/constants';

export interface ShareBookmarkClipInput {
	chapterId: string;
	versionId?: string;
	startSeconds: number;
	endSeconds?: number | null;
	durationSeconds?: number;
	note?: string | null;
}

export type ShareBookmarkClipResult =
	| { ok: true; id: string; url: string; copied: boolean }
	| { ok: false; error: string; needsSubscription?: boolean };

export async function shareBookmarkClip(
	input: ShareBookmarkClipInput
): Promise<ShareBookmarkClipResult> {
	const { startSeconds, endSeconds } = resolveClipRangeForBookmark({
		timestampSeconds: input.startSeconds,
		endTimestampSeconds: input.endSeconds ?? null,
		durationSeconds: input.durationSeconds ?? null
	});

	try {
		const res = await fetch('/api/clips', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				chapterId: input.chapterId,
				versionId: input.versionId ?? 'default',
				startSeconds,
				endSeconds,
				note: input.note?.trim() ?? ''
			})
		});
		const payload = await res.json().catch(() => null);
		if (res.status === 401 || res.status === 403) {
			return {
				ok: false,
				error: payload?.error ?? strings.helpers.clipNeedsSubError,
				needsSubscription: true
			};
		}
		if (!res.ok || !payload?.url) {
			return { ok: false, error: payload?.error ?? strings.helpers.clipCreateError };
		}

		const fullUrl =
			typeof window !== 'undefined' ? window.location.origin + payload.url : String(payload.url);

		let copied = false;
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			try {
				await navigator.clipboard.writeText(fullUrl);
				copied = true;
			} catch {
				copied = false;
			}
		}

		trackEvent('clip_create', {
			chapterId: input.chapterId,
			durationSeconds: endSeconds - startSeconds
		});
		if (copied) {
			trackEvent('share_copy', { kind: 'clip_link', clipId: payload.id });
		}

		return { ok: true, id: payload.id, url: fullUrl, copied };
	} catch {
		return { ok: false, error: strings.helpers.clipNetworkError };
	}
}
