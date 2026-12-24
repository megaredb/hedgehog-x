<script lang="ts">
	import ImageLightbox from '$lib/features/media/MediaLightbox.svelte';
	import MomentSubmissionModal from '$lib/features/moments/ui/MomentSubmissionModal.svelte';
	import type { OfflineChapter, OfflineIllustration } from '$lib/features/offline-db';
	import { strings } from '$lib/shared/constants';

	interface Props {
		volumeId: string;
		selectedVersionId: string;
		chapters: OfflineChapter[];
		illustrations: OfflineIllustration[];
		selectedIllustration: OfflineIllustration | null;
		lightboxOpen?: boolean;
		canSubmitTimecodes?: boolean;
		proposeModalOpen?: boolean;
		proposeIllustrationId?: string | null;
	}

	let {
		volumeId,
		selectedVersionId,
		chapters,
		illustrations,
		selectedIllustration,
		lightboxOpen = $bindable(false),
		canSubmitTimecodes = false,
		proposeModalOpen = $bindable(false),
		proposeIllustrationId = null
	}: Props = $props();
</script>

{#if selectedIllustration}
	<ImageLightbox
		bind:open={lightboxOpen}
		src={selectedIllustration.imageUrl}
		alt={selectedIllustration.caption || strings.broadcasts.illustrationFallback}
		caption={selectedIllustration.caption}
	/>
{/if}

{#if canSubmitTimecodes}
	<MomentSubmissionModal
		bind:open={proposeModalOpen}
		{volumeId}
		versionId={selectedVersionId}
		initialIllustrationId={proposeIllustrationId}
		{chapters}
		{illustrations}
	/>
{/if}
