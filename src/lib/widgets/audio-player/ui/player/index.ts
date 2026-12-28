import Root from '$lib/widgets/audio-player/ui/player/audio-player.svelte';
import ControlBar from '$lib/widgets/audio-player/ui/player/audio-player-control-bar.svelte';
import ControlGroup from '$lib/widgets/audio-player/ui/player/audio-player-control-group.svelte';
import FastForward from '$lib/widgets/audio-player/ui/player/audio-player-fast-forward.svelte';
import Play from '$lib/widgets/audio-player/ui/player/audio-player-play.svelte';
import Rewind from '$lib/widgets/audio-player/ui/player/audio-player-rewind.svelte';
import SeekBar from '$lib/widgets/audio-player/ui/player/audio-player-seek-bar.svelte';
import SkipBack from '$lib/widgets/audio-player/ui/player/audio-player-skip-back.svelte';
import SkipForward from '$lib/widgets/audio-player/ui/player/audio-player-skip-forward.svelte';
import TimeDisplay from '$lib/widgets/audio-player/ui/player/audio-player-time-display.svelte';
import Volume from '$lib/widgets/audio-player/ui/player/audio-player-volume.svelte';
import Speed from '$lib/widgets/audio-player/ui/player/audio-player-speed.svelte';
import SleepTimer from '$lib/widgets/audio-player/ui/player/audio-player-sleep-timer.svelte';
import Download from '$lib/widgets/audio-player/ui/player/audio-player-download.svelte';
import Button from '$lib/widgets/audio-player/ui/player/audio-player-button.svelte';
import SeekSlider from '$lib/widgets/audio-player/ui/player/audio-seek-slider.svelte';
import MostReplayedWave from '$lib/widgets/audio-player/ui/player/most-replayed-wave.svelte';
import { isAnyAudioPopoverOpen } from '$lib/widgets/audio-player/ui/player/audio-popover-open.svelte';

export {
	Root,
	ControlBar,
	ControlGroup,
	FastForward,
	Play,
	Rewind,
	SeekBar,
	SkipBack,
	SkipForward,
	TimeDisplay,
	Volume,
	Speed,
	SleepTimer,
	Download,
	Button,
	SeekSlider,
	MostReplayedWave,
	isAnyAudioPopoverOpen,

	//
	Root as AudioPlayer,
	ControlBar as AudioPlayerControlBar,
	ControlGroup as AudioPlayerControlGroup,
	FastForward as AudioPlayerFastForward,
	Play as AudioPlayerPlay,
	Rewind as AudioPlayerRewind,
	SeekBar as AudioPlayerSeekBar,
	SkipBack as AudioPlayerSkipBack,
	SkipForward as AudioPlayerSkipForward,
	TimeDisplay as AudioPlayerTimeDisplay,
	Volume as AudioPlayerVolume,
	Speed as AudioPlayerSpeed,
	SleepTimer as AudioPlayerSleepTimer,
	Download as AudioPlayerDownload,
	Button as AudioPlayerButton,
	SeekSlider as AudioSeekSlider
};
