import { getMediaUrlCandidates } from '$lib/shared/lib/utils';

/** Minimal audio surface required for reading metadata duration. */
export interface AudioProbeTarget {
	preload: string;
	src: string;
	readonly duration: number;
	addEventListener(type: string, listener: () => void): void;
	removeEventListener(type: string, listener: () => void): void;
}

export interface AudioProbeEnvironment {
	candidates?: (url: string) => string[];
	createAudio?: () => AudioProbeTarget;
}

export function roundAudioDuration(seconds: number): number | null {
	if (!Number.isFinite(seconds) || seconds <= 0) return null;
	return Math.round(seconds * 1000) / 1000;
}

/**
 * Resolves the duration from the first playable media URL candidate.
 * Candidates are tried in order until one loads metadata; `onSettled` is always
 * called exactly once after the probe finishes or fails.
 */
export function probeAudioDuration(
	url: string,
	onResolved: (seconds: number) => void,
	onSettled: () => void = () => {},
	env: AudioProbeEnvironment = {}
): void {
	const candidates = (env.candidates ?? getMediaUrlCandidates)(url);
	if (candidates.length === 0) {
		onSettled();
		return;
	}

	const createAudio = env.createAudio ?? (() => new Audio() as unknown as AudioProbeTarget);
	let index = 0;
	let settled = false;
	const settle = () => {
		if (settled) return;
		settled = true;
		onSettled();
	};

	const tryNext = () => {
		if (index >= candidates.length) {
			settle();
			return;
		}
		const candidate = candidates[index++];
		const audio = createAudio();
		audio.preload = 'metadata';
		const cleanup = () => {
			audio.removeEventListener('loadedmetadata', onLoaded);
			audio.removeEventListener('error', onError);
			audio.src = '';
		};
		const onLoaded = () => {
			const duration = roundAudioDuration(audio.duration);
			cleanup();
			if (duration !== null) {
				onResolved(duration);
				settle();
			} else {
				tryNext();
			}
		};
		const onError = () => {
			cleanup();
			tryNext();
		};
		audio.addEventListener('loadedmetadata', onLoaded);
		audio.addEventListener('error', onError);
		audio.src = candidate;
	};

	tryNext();
}
