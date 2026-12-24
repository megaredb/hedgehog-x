/**
 * Pure session-identity decisions shared by the auth cache reset and its tests.
 * A browser that already had another identity (or a guest) must not keep
 * SSR pages rendered for the previous session after login/logout.
 */
export function shouldClearAuthPageCache(
	previousUserId: string | null,
	nextUserId: string | null
): boolean {
	return previousUserId !== nextUserId;
}

/**
 * Player state is reused for a guest→user transition so a listener keeps the
 * current track after signing in, but must be dropped on logout or A→B switches.
 */
export function shouldClearAudioLocalState(
	previousUserId: string | null,
	nextUserId: string | null
): boolean {
	return previousUserId !== nextUserId && (previousUserId !== null || nextUserId === null);
}
