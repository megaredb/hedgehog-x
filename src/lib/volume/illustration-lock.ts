export interface ChapterIllustrationTiming {
	chapterId: string;
	illustrationId: string;
	showAtSeconds: number;
}

export interface ChapterProgressSnapshot {
	progressSeconds: number;
	isCompleted: boolean;
}

/** Chapters an illustration belongs to. Illustrations without timing are volume-level. */
export function illustrationChapterIds(
	illustrationId: string,
	timings: ChapterIllustrationTiming[]
): string[] {
	const ids = new Set<string>();
	for (const timing of timings) {
		if (timing.illustrationId === illustrationId) ids.add(timing.chapterId);
	}
	return [...ids];
}

/**
 * A chapter illustration is hidden until at least one related chapter has
 * actually been started. Volume-level art has no chapter and is not locked by
 * this rule.
 */
export function isIllustrationChapterLocked(
	illustrationId: string,
	timings: ChapterIllustrationTiming[],
	playedChapterIds: ReadonlySet<string>
): boolean {
	const chapterIds = illustrationChapterIds(illustrationId, timings);
	return chapterIds.length > 0 && !chapterIds.some((chapterId) => playedChapterIds.has(chapterId));
}

/**
 * An illustration with chapter timings stays hidden until the user reaches
 * `showAtSeconds` in at least one linked chapter (or completes that chapter).
 * Volume-level illustrations without timings are never spoiler-locked.
 */
export function isIllustrationTimingLocked(
	illustrationId: string,
	timings: ChapterIllustrationTiming[],
	progressByChapterId: ReadonlyMap<string, ChapterProgressSnapshot>
): boolean {
	const matching = timings.filter((timing) => timing.illustrationId === illustrationId);
	if (matching.length === 0) return false;
	return !matching.some((timing) => {
		const progress = progressByChapterId.get(timing.chapterId);
		if (!progress) return false;
		if (progress.isCompleted) return true;
		if (timing.showAtSeconds <= 0) return progress.progressSeconds > 0;
		return progress.progressSeconds >= timing.showAtSeconds;
	});
}

/** Earliest showAtSeconds for an illustration, or null if volume-level. */
export function illustrationUnlockSeconds(
	illustrationId: string,
	timings: ChapterIllustrationTiming[]
): number | null {
	const matching = timings.filter((timing) => timing.illustrationId === illustrationId);
	if (matching.length === 0) return null;
	return Math.min(...matching.map((timing) => Math.max(0, timing.showAtSeconds)));
}
