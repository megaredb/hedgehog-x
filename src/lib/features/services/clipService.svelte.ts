import { SvelteMap } from 'svelte/reactivity';
import { resolveClipRangeForBookmark } from '$lib/entities/clip';
import { shareBookmarkClip } from '$lib/features/services/clipShare';
import { strings } from '$lib/shared/constants';

export interface SharedClipRef {
	id: string;
	isPublic: boolean;
}

export interface BookmarkClipTarget {
	bookmarkId: string;
	chapterId: string;
	versionId?: string | null;
	timestampSeconds: number;
	endTimestampSeconds?: number | null;
	durationSeconds?: number | null;
	note?: string | null;
}

export function buildClipKey(
	chapterId: string,
	versionId: string | null | undefined,
	start: number,
	end: number | null | undefined
): string {
	return `${chapterId}|${versionId ?? 'default'}|${start}|${end ?? ''}`;
}

export function clipKeyForTarget(target: BookmarkClipTarget): string {
	const range = resolveClipRangeForBookmark({
		timestampSeconds: target.timestampSeconds,
		endTimestampSeconds: target.endTimestampSeconds ?? null,
		durationSeconds: target.durationSeconds ?? null
	});
	return buildClipKey(target.chapterId, target.versionId, range.startSeconds, range.endSeconds);
}

/**
 * Shared reactive controller for bookmark clip links (`/api/clips`).
 * Eliminates duplicated CRUD / clipboard / visibility logic between `/bookmarks`
 * and `VolumeBookmarksTab`.
 */
export class SharedClipsController {
	readonly clips = new SvelteMap<string, SharedClipRef>();
	sharingBookmarkId = $state<string | null>(null);
	copiedBookmarkId = $state<string | null>(null);
	errorModalOpen = $state(false);
	errorText = $state('');
	needsSub = $state(false);
	private copyTimer: ReturnType<typeof setTimeout> | null = null;

	getForTarget(target: BookmarkClipTarget | null): SharedClipRef | null {
		if (!target) return null;
		return this.clips.get(clipKeyForTarget(target)) ?? null;
	}

	async load(enabled: boolean): Promise<void> {
		if (!enabled) return;
		try {
			const res = await fetch('/api/clips');
			if (!res.ok) return;
			const payload = (await res.json()) as {
				clips?: Array<{
					id: string;
					chapterId: string;
					versionId: string;
					startSeconds: number;
					endSeconds: number;
					isPublic: boolean;
				}>;
			};
			this.clips.clear();
			for (const clip of payload.clips ?? []) {
				this.clips.set(
					buildClipKey(clip.chapterId, clip.versionId, clip.startSeconds, clip.endSeconds),
					{ id: clip.id, isPublic: clip.isPublic }
				);
			}
		} catch {
			// Ignore network errors; clips remain best-effort.
		}
	}

	async copyLink(clipId: string, bookmarkId: string): Promise<void> {
		if (typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(`${window.location.origin}/bookmarks/${clipId}`);
			this.copiedBookmarkId = bookmarkId;
			if (this.copyTimer) clearTimeout(this.copyTimer);
			this.copyTimer = setTimeout(() => {
				if (this.copiedBookmarkId === bookmarkId) this.copiedBookmarkId = null;
				this.copyTimer = null;
			}, 2500);
		} catch {
			// Ignore clipboard errors.
		}
	}

	async setVisibility(target: BookmarkClipTarget, isPublic: boolean): Promise<boolean> {
		const key = clipKeyForTarget(target);
		const clip = this.clips.get(key);
		if (!clip) return false;
		try {
			const res = await fetch(`/api/clips/${clip.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ isPublic })
			});
			if (!res.ok) return false;
			this.clips.set(key, { ...clip, isPublic });
			return true;
		} catch {
			return false;
		}
	}

	async share(target: BookmarkClipTarget, canShare: boolean): Promise<void> {
		if (this.sharingBookmarkId) return;
		if (!canShare) {
			this.needsSub = true;
			this.errorText = strings.bookmarks.shareSubscriptionRequired;
			this.errorModalOpen = true;
			return;
		}

		const key = clipKeyForTarget(target);
		const existing = this.clips.get(key);
		this.sharingBookmarkId = target.bookmarkId;
		try {
			if (existing) {
				if (!existing.isPublic) await this.setVisibility(target, true);
				await this.copyLink(existing.id, target.bookmarkId);
				return;
			}
			const res = await shareBookmarkClip({
				chapterId: target.chapterId,
				versionId: target.versionId ?? 'default',
				startSeconds: target.timestampSeconds,
				endSeconds: target.endTimestampSeconds ?? null,
				durationSeconds: target.durationSeconds ?? 0,
				note: target.note ?? null
			});
			if (!res.ok) {
				this.needsSub = Boolean(res.needsSubscription);
				this.errorText = res.error;
				this.errorModalOpen = true;
				return;
			}
			this.clips.set(key, { id: res.id, isPublic: true });
			await this.copyLink(res.id, target.bookmarkId);
		} finally {
			this.sharingBookmarkId = null;
		}
	}

	async syncEdited(
		previousTarget: BookmarkClipTarget | null,
		nextTarget: BookmarkClipTarget
	): Promise<void> {
		if (!previousTarget) return;
		const previousKey = clipKeyForTarget(previousTarget);
		const previousClip = this.clips.get(previousKey);
		if (!previousClip) return;

		const nextRange = resolveClipRangeForBookmark({
			timestampSeconds: nextTarget.timestampSeconds,
			endTimestampSeconds: nextTarget.endTimestampSeconds ?? null,
			durationSeconds: nextTarget.durationSeconds ?? null
		});
		try {
			const res = await fetch(`/api/clips/${previousClip.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					startSeconds: nextRange.startSeconds,
					endSeconds: nextRange.endSeconds,
					note: nextTarget.note ?? null
				})
			});
			if (res.ok) {
				const updated = (await res.json().catch(() => null)) as {
					startSeconds?: number;
					endSeconds?: number;
					isPublic?: boolean;
				} | null;
				const nextKey = buildClipKey(
					nextTarget.chapterId,
					nextTarget.versionId,
					updated?.startSeconds ?? nextRange.startSeconds,
					updated?.endSeconds ?? nextRange.endSeconds
				);
				this.clips.delete(previousKey);
				this.clips.set(nextKey, {
					id: previousClip.id,
					isPublic: updated?.isPublic ?? previousClip.isPublic
				});
			} else if (res.status === 409) {
				const errorPayload = (await res.json().catch(() => null)) as { error?: string } | null;
				this.needsSub = false;
				this.errorText = errorPayload?.error ?? strings.bookmarks.shareUpdateFailed;
				this.errorModalOpen = true;
			}
		} catch {
			// Best-effort: bookmark itself is already saved locally.
		}
	}

	async deleteForTarget(target: BookmarkClipTarget | null): Promise<void> {
		if (!target) return;
		const key = clipKeyForTarget(target);
		const clip = this.clips.get(key);
		if (!clip) return;
		try {
			await fetch(`/api/clips/${clip.id}`, { method: 'DELETE' });
			this.clips.delete(key);
		} catch {
			// Best-effort: bookmark itself is already deleted locally.
		}
	}

	destroy(): void {
		if (this.copyTimer) {
			clearTimeout(this.copyTimer);
			this.copyTimer = null;
		}
	}
}
