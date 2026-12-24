import { strings } from '$lib/shared/constants';

export type VolumeCompletionStatus = 'released' | 'recording';

export interface VolumeCompletionSource {
	status?: string | null;
	volumeNumber?: number | null;
}

export interface VolumeCompletionCopy {
	heading: string;
	description: string;
	status: VolumeCompletionStatus;
}

export interface VolumeCompletionStatusCopy {
	title: string;
	description: string;
}

/** Header copy and the state of the fallback card shown when there is no next volume. */
export function volumeCompletionCopy(
	currentVolume: VolumeCompletionSource | undefined | null,
	hasNextVolume: boolean
): VolumeCompletionCopy {
	const completed = currentVolume?.status === 'completed';
	return {
		heading: hasNextVolume ? strings.volume.nextVolume : strings.volume.volumeFinishedHeading,
		description: hasNextVolume
			? strings.volume.nextVolumeDescription(currentVolume?.volumeNumber ?? null)
			: completed
				? strings.volume.volumeFinishedAll
				: strings.volume.volumeOngoing,
		status: completed ? 'released' : 'recording'
	};
}

export function volumeCompletionStatusCopy(
	status: VolumeCompletionStatus
): VolumeCompletionStatusCopy {
	return status === 'released'
		? {
				title: strings.volume.volumeReleasedStatus,
				description: strings.volume.volumeReleasedStatusDesc
			}
		: {
				title: strings.volume.volumeRecordingStatus,
				description: strings.volume.volumeRecordingStatusDesc
			};
}
