<script lang="ts">
	import GlobalPlayerMomentsPanel from './GlobalPlayerMomentsPanel.svelte';
	import type { GlobalPlayerMoment } from './global-player-model';

	interface Props {
		title: string;
		moments: GlobalPlayerMoment[];
		currentMoment: GlobalPlayerMoment | null;
		isBroadcast: boolean;
		showSpoilers: boolean;
		canSeek: boolean;
		undoSeekVisible: boolean;
		isMomentLocked: (moment: GlobalPlayerMoment) => boolean;
		momentDisplaySeconds: (moment: GlobalPlayerMoment) => number;
		onSeek: (moment: GlobalPlayerMoment) => void;
		onToggleSpoilers: () => void;
		onClose: () => void;
	}

	let {
		title,
		moments,
		currentMoment,
		isBroadcast,
		showSpoilers,
		canSeek,
		undoSeekVisible,
		isMomentLocked,
		momentDisplaySeconds,
		onSeek,
		onToggleSpoilers,
		onClose
	}: Props = $props();
</script>

<div
	class="fixed right-3 z-95 hidden w-[min(92vw,360px)] rounded-xl border border-border bg-background/95 p-3 shadow-xl backdrop-blur transition-[bottom] duration-200 md:block {undoSeekVisible
		? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom))]'
		: 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))]'}"
	role="region"
	aria-label={title}
>
	<GlobalPlayerMomentsPanel
		{title}
		{moments}
		{currentMoment}
		{isBroadcast}
		{showSpoilers}
		{canSeek}
		listClass="max-h-60"
		{isMomentLocked}
		{momentDisplaySeconds}
		{onSeek}
		{onToggleSpoilers}
		{onClose}
	/>
</div>
