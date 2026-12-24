export type SupervisedValue = string | number;

/** How long the value-change overlay stays visible after a change. */
export const VALUE_CHANGE_VISIBLE_MS = 700;

/**
 * Returns the first supervised value that differs from the previous snapshot.
 * Growing the array counts as a change of the newly appended value; a shorter
 * array only reports values that are still present and differ.
 */
export function findChangedValue(
	previous: readonly SupervisedValue[],
	current: readonly SupervisedValue[]
): SupervisedValue | null {
	const sharedLength = Math.min(previous.length, current.length);
	for (let i = 0; i < sharedLength; i++) {
		if (current[i] !== previous[i]) return current[i];
	}
	return current.length > previous.length ? (current[previous.length] ?? null) : null;
}
