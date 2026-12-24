<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import MomentSubmissionModal from '$lib/features/moments/ui/MomentSubmissionModal.svelte';

	interface Props {
		open?: boolean;
	}

	let { open = $bindable(false) }: Props = $props();
</script>

<MomentSubmissionModal
	bind:open
	chapterId={String(audioStore.currentTrack?.id ?? '')}
	volumeId={typeof audioStore.currentTrack?.volumeId === 'string'
		? audioStore.currentTrack.volumeId
		: ''}
	versionId={typeof audioStore.currentTrack?.versionId === 'string'
		? audioStore.currentTrack.versionId
		: 'default'}
	initialSeconds={audioStore.currentTime}
/>
