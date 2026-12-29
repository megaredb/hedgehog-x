/** Mutable per-image state while the browser walks through the mirror candidates. */
export interface ImageAttempt {
	/** Index of the candidate currently rendered by the `<img>`. */
	candidateIndex: number;
	/** Every candidate failed: keep the blurhash placeholder instead of a broken image. */
	failed: boolean;
	/** Candidate whose error was already handled (dedupes repeated error events). */
	handledErrorIndex: number;
}

export function initialImageAttempt(): ImageAttempt {
	return { candidateIndex: 0, failed: false, handledErrorIndex: -1 };
}

/**
 * Handles an `<img>` error: moves to the next candidate or marks the image as failed.
 * Repeated errors for the same candidate return the same object so callers can skip work.
 */
export function advanceImageAttempt(attempt: ImageAttempt, candidateCount: number): ImageAttempt {
	if (attempt.handledErrorIndex === attempt.candidateIndex) return attempt;
	const nextIndex = attempt.candidateIndex + 1;
	if (nextIndex < candidateCount) {
		return {
			candidateIndex: nextIndex,
			failed: false,
			handledErrorIndex: attempt.candidateIndex
		};
	}
	return { ...attempt, failed: true, handledErrorIndex: attempt.candidateIndex };
}

/** A successful load clears the failed flag; unchanged state is returned by reference. */
export function imageAttemptSucceeded(attempt: ImageAttempt): ImageAttempt {
	return attempt.failed ? { ...attempt, failed: false } : attempt;
}
