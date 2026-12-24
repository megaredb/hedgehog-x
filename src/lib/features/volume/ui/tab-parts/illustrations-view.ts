import { isBroadcastProgressKey, splitAudioVersionKey } from '$lib/entities/audio';
import {
	illustrationChapterIds,
	illustrationUnlockSeconds,
	isIllustrationTimingLocked,
	type ChapterProgressSnapshot
} from '$lib/entities/volume';
import type {
	OfflineChapter,
	OfflineIllustration,
	OfflineProgress
} from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';
import { formatDuration } from '$lib/shared/lib/utils';

export interface IllustrationTiming {
	chapterId: string;
	versionId?: string;
	illustrationId: string;
	showAtSeconds: number;
	title?: string;
}

export interface ServerChapterProgress {
	chapterId: string;
	versionId: string;
	progressSeconds: number;
	isCompleted: boolean | null;
}

export interface CurrentChapterProgress {
	chapterId: string;
	progressSeconds: number;
	isPlaying: boolean;
}

export interface IllustrationGroup {
	key: string;
	title: string;
	items: OfflineIllustration[];
}

export interface IllustrationGroupView {
	key: string;
	title: string;
	items: IllustrationCardView[];
}

export interface IllustrationCardView {
	illustration: OfflineIllustration;
	locked: boolean;
	lockLabel: string;
	moments: IllustrationTiming[];
}

export interface IllustrationLockContext {
	timings: IllustrationTiming[];
	progressByChapterId: ReadonlyMap<string, ChapterProgressSnapshot>;
	showAll: boolean;
	revealedIds: ReadonlySet<string>;
}

export interface IllustrationGroupsInput extends IllustrationLockContext {
	illustrations: readonly OfflineIllustration[];
	chapters: readonly OfflineChapter[];
}

/** Pick the timings for the selected voice version, falling back to the default one. */
export function selectVersionTimings(
	timings: IllustrationTiming[],
	selectedVersionId: string
): IllustrationTiming[] {
	const active = selectedVersionId || 'default';
	const customChapters = new Set<string>();
	if (active !== 'default') {
		for (const timing of timings) {
			if ((timing.versionId ?? 'default') === active) customChapters.add(timing.chapterId);
		}
	}
	return timings.filter((timing) => {
		const version = timing.versionId ?? 'default';
		if (customChapters.has(timing.chapterId)) return version === active;
		return version === 'default';
	});
}

/** Merge server, local Dexie and the currently playing chapter into one progress map. */
export function mergeChapterProgress(
	serverProgress: readonly ServerChapterProgress[],
	localProgress: readonly OfflineProgress[],
	current: CurrentChapterProgress | null
): Map<string, ChapterProgressSnapshot> {
	const map = new Map<string, ChapterProgressSnapshot>();
	const merge = (chapterId: string, seconds: number, completed: boolean) => {
		if (!chapterId) return;
		const prev = map.get(chapterId);
		map.set(chapterId, {
			progressSeconds: Math.max(prev?.progressSeconds ?? 0, seconds),
			isCompleted: Boolean(prev?.isCompleted || completed)
		});
	};

	for (const saved of serverProgress) {
		if (saved.isCompleted || saved.progressSeconds > 0) {
			merge(saved.chapterId, saved.progressSeconds, Boolean(saved.isCompleted));
		}
	}
	for (const saved of localProgress) {
		if (saved.broadcastId || isBroadcastProgressKey(saved.chapterId)) continue;
		if (!saved.isCompleted && saved.progressSeconds <= 0) continue;
		const baseId = saved.baseChapterId ?? splitAudioVersionKey(saved.chapterId).chapterId;
		merge(baseId, saved.progressSeconds, Boolean(saved.isCompleted));
	}
	if (current && current.chapterId && (current.progressSeconds > 0 || current.isPlaying)) {
		merge(current.chapterId, current.progressSeconds, false);
	}
	return map;
}

/** Group illustrations by the first linked chapter; volume-level art goes last. */
export function groupIllustrations(
	illustrations: readonly OfflineIllustration[],
	chapters: readonly OfflineChapter[],
	timings: IllustrationTiming[]
): IllustrationGroup[] {
	const groups = new Map<string, IllustrationGroup>();
	const ungrouped: OfflineIllustration[] = [];

	for (const item of illustrations) {
		const ids = illustrationChapterIds(item.id, timings);
		const chapter = chapters.find((candidate) => ids.includes(candidate.id));
		if (!chapter) {
			ungrouped.push(item);
			continue;
		}
		const group = groups.get(chapter.id) ?? {
			key: chapter.id,
			title: /^Глава\s/i.test(chapter.title)
				? chapter.title
				: strings.volume.illustrationsChapterHeading(chapter.chapterNumber, chapter.title),
			items: []
		};
		group.items.push(item);
		groups.set(chapter.id, group);
	}

	const chapterById = new Map(chapters.map((chapter) => [chapter.id, chapter]));
	const ordered = [...groups.values()].sort(
		(a, b) =>
			(chapterById.get(a.key)?.chapterNumber ?? 0) - (chapterById.get(b.key)?.chapterNumber ?? 0)
	);
	if (ungrouped.length > 0) {
		ordered.push({
			key: 'volume',
			title: strings.volume.illustrationsVolumeHeading,
			items: ungrouped
		});
	}
	return ordered;
}

export function isIllustrationSpoilerLocked(
	illustrationId: string,
	context: IllustrationLockContext
): boolean {
	if (context.showAll || context.revealedIds.has(illustrationId)) return false;
	return isIllustrationTimingLocked(illustrationId, context.timings, context.progressByChapterId);
}

export function illustrationLockLabel(
	illustrationId: string,
	timings: IllustrationTiming[]
): string {
	const seconds = illustrationUnlockSeconds(illustrationId, timings);
	if (seconds != null && seconds > 0) {
		return strings.volume.spoilerWithTime(formatDuration(seconds));
	}
	return strings.volume.spoilerChapter;
}

export function linkedIllustrationMoments(
	illustrationId: string,
	timings: IllustrationTiming[]
): IllustrationTiming[] {
	return timings.filter(
		(timing) => timing.illustrationId === illustrationId && Boolean(timing.title?.trim())
	);
}

export function illustrationSpoilerTextClass(locked: boolean): string {
	return locked ? 'blur-[5px] select-none' : '';
}

export function illustrationSpoilerImageClass(locked: boolean): string {
	return locked ? 'scale-105 blur-xl' : '';
}

export function buildIllustrationGroups(input: IllustrationGroupsInput): IllustrationGroupView[] {
	return groupIllustrations(input.illustrations, input.chapters, input.timings).map((group) => ({
		key: group.key,
		title: group.title,
		items: group.items.map((illustration) => ({
			illustration,
			locked: isIllustrationSpoilerLocked(illustration.id, input),
			lockLabel: illustrationLockLabel(illustration.id, input.timings),
			moments: linkedIllustrationMoments(illustration.id, input.timings)
		}))
	}));
}
