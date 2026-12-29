<script lang="ts">
	import * as AudioPlayer from '$lib/widgets/audio-player/ui/player/index.js';

	interface Props {
		remaining?: boolean;
		class?: string;
		hasProgramBar: boolean;
		programTime: number;
		programDuration: number;
		showChapterTime: boolean;
		onToggleTime: (() => void) | null;
	}

	let {
		remaining = false,
		class: className = '',
		hasProgramBar,
		programTime,
		programDuration,
		showChapterTime,
		onToggleTime
	}: Props = $props();
</script>

<AudioPlayer.TimeDisplay
	class={className}
	programTime={hasProgramBar ? programTime : null}
	programDuration={hasProgramBar ? programDuration : null}
	showChapterTime={hasProgramBar && showChapterTime}
	onToggleTime={hasProgramBar ? onToggleTime : null}
	{remaining}
/>
