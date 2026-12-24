import { strings } from '$lib/shared/constants';

export const MAX_ERROR_RETRIES = 3;
export const ERROR_RETRY_DELAY = 1000;

/** MediaError codes, spelled out so this helper does not need a DOM. */
const MEDIA_ERR_ABORTED = 1;
const MEDIA_ERR_NETWORK = 2;
const MEDIA_ERR_DECODE = 3;
const MEDIA_ERR_SRC_NOT_SUPPORTED = 4;

export interface AudioErrorInfo {
	message: string;
	recoverable: boolean;
}

/**
 * Maps a MediaError code (or an ErrorEvent message when the element has no
 * MediaError) to the user-facing copy and whether an automatic retry applies.
 */
export function describeAudioError(
	code: number | null | undefined,
	eventMessage?: string
): AudioErrorInfo {
	if (code !== null && code !== undefined) {
		if (code === MEDIA_ERR_ABORTED) {
			return { message: strings.player.audioErrorCancelled, recoverable: true };
		}
		if (code === MEDIA_ERR_NETWORK) {
			return { message: strings.player.audioErrorNetwork, recoverable: true };
		}
		if (code === MEDIA_ERR_DECODE) {
			return { message: strings.player.audioErrorDecode, recoverable: false };
		}
		if (code === MEDIA_ERR_SRC_NOT_SUPPORTED) {
			return { message: strings.player.audioErrorUnsupported, recoverable: true };
		}
		return { message: strings.player.audioErrorUnknown(code), recoverable: true };
	}
	if (eventMessage !== undefined) {
		return { message: eventMessage, recoverable: true };
	}
	return { message: 'Unknown audio error', recoverable: false };
}

export function shouldRetryAudioError(recoverable: boolean, retryCount: number): boolean {
	return recoverable && retryCount < MAX_ERROR_RETRIES;
}

/** Exponential backoff for the retry with the given 1-based attempt number. */
export function retryDelayMs(attempt: number): number {
	return 2 ** (attempt - 1) * ERROR_RETRY_DELAY;
}

export function formatAudioErrorMessage(
	recoverable: boolean,
	retryCount: number,
	message: string
): string {
	return recoverable && retryCount >= MAX_ERROR_RETRIES
		? strings.player.audioErrorAfterAttempts(MAX_ERROR_RETRIES, message)
		: message;
}
