import type { Track } from '$lib/entities/audio';

/**
 * Stable identity of the track the provider is attached to. A key change means
 * "load this track again": version, broadcast and clip bounds are part of it.
 */
export function buildTrackKey(track: Track | null | undefined): string | null {
	if (!track) return null;
	const version = typeof track.versionId === 'string' ? track.versionId : 'default';
	const broadcast = typeof track.broadcastId === 'string' ? track.broadcastId : '';
	const clip =
		track.clipPreview === true ? `::clip:${track.clipStart ?? ''}:${track.clipEnd ?? ''}` : '';
	return `${track.id ?? ''}::${version}::${broadcast}${clip}`;
}
