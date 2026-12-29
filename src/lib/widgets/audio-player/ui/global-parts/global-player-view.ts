import type { Track } from '$lib/entities/audio';
import type { BroadcastProgressMarker, BroadcastProgramBar } from '$lib/entities/broadcast';
import type {
	GlobalPlayerMoment,
	GlobalPlayerPlaybackSource,
	GlobalPlayerSeekMarker
} from './global-player-model';

/** Everything the global player chrome renders, derived once in GlobalPlayer. */
export interface GlobalPlayerView {
	track: Track | null;
	isLiveBroadcast: boolean;
	isBroadcast: boolean;
	isBroadcastHost: boolean;
	hideChapterNavButtons: boolean;
	playbackSource: GlobalPlayerPlaybackSource;
	showSourceBadge: boolean;
	activeArtwork: string | undefined;
	volumeHref: string | undefined;
	hasProgramBar: boolean;
	programBar: BroadcastProgramBar | null;
	programTime: number;
	programDuration: number;
	programMarkers: BroadcastProgressMarker[];
	showChapterTime: boolean;
	moments: GlobalPlayerMoment[];
	momentsPanelTitle: string;
	hasMomentPanelContent: boolean;
	currentChapterMoment: GlobalPlayerMoment | null;
	showSpoilerMoments: boolean;
	bookmarkMarkers: GlobalPlayerSeekMarker[];
	combinedSeekMarkers: GlobalPlayerSeekMarker[];
	mostReplayed: number[] | null;
	progress: number;
	playbackRate: number;
	undoSeekAvailable: boolean;
	lastSeekFrom: number | null;
	canSubmitTimecodes: boolean;
	canSeekMoments: boolean;
	isMomentsPanelOpen: boolean;
	isSpeedMenuOpen: boolean;
	isMomentLocked: (moment: GlobalPlayerMoment) => boolean;
	momentDisplaySeconds: (moment: GlobalPlayerMoment) => number;
}

/** State transitions the global player chrome can trigger. */
export interface GlobalPlayerActions {
	openBookmark: () => void;
	openTimecode: () => void;
	toggleTime: () => void;
	toggleSpoilers: () => void;
	seekMoment: (moment: GlobalPlayerMoment) => void;
	seekProgram: (programSeconds: number) => void;
	previewProgram: (programSeconds: number | null) => void;
	undoSeek: () => void;
	dismissUndoSeek: () => void;
	setPlaybackRate: (rate: number) => void;
	setMomentsPanelOpen: (open: boolean) => void;
	setSpeedMenuOpen: (open: boolean) => void;
}
