import { CLIP_MAX_SECONDS, CLIP_MIN_SECONDS } from '$lib/clips/domain';
import { trackEvent } from '$lib/client/analytics';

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
	const maxDuration = Math.max(CLIP_MIN_SECONDS, Math.ceil(input.durationSeconds || 300));
	const startSeconds = Math.max(
		0,
		Math.min(maxDuration - CLIP_MIN_SECONDS, Math.floor(input.startSeconds || 0))
	);
	const rawEnd =
		input.endSeconds != null && input.endSeconds > startSeconds
			? Math.floor(input.endSeconds)
			: startSeconds + 30;
	const endSeconds = Math.max(
		startSeconds + CLIP_MIN_SECONDS,
		Math.min(maxDuration, startSeconds + CLIP_MAX_SECONDS, rawEnd)
	);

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
				error: payload?.error ?? 'Поделиться фрагментом доступно с активной подпиской',
				needsSubscription: true
			};
		}
		if (!res.ok || !payload?.url) {
			return { ok: false, error: payload?.error ?? 'Не удалось создать ссылку на фрагмент' };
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
		return { ok: false, error: 'Ошибка сети. Попробуйте ещё раз.' };
	}
}
