export interface MomentSpoilerContext {
	timestampSeconds: number;
	reachedSeconds: number;
	showAllSpoilers: boolean;
	isChapterCompleted: boolean;
}

/**
 * Determines whether a chapter moment should be hidden behind a spoiler.
 * Applies to regular playback, live broadcasts, and broadcast replays for all
 * users (including admins and hosts): future moments stay hidden until playback
 * reaches them, unless spoilers are explicitly revealed or playback completed.
 */
export function isMomentSpoilerLocked(ctx: MomentSpoilerContext): boolean {
	if (ctx.showAllSpoilers || ctx.isChapterCompleted) return false;
	if (ctx.timestampSeconds <= 0) return ctx.reachedSeconds <= 0;
	return ctx.timestampSeconds > ctx.reachedSeconds;
}
