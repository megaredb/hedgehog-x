<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import { db } from '$lib/features/offline-db';
	import { Download } from '$lib/features/downloads';
	import { useDexie } from '$lib/features/offline-db';
	import type { ButtonSize, ButtonVariant } from '$lib/shared/ui/button/index.js';
	import {
		downloadChapterFromTrack,
		downloadVersionFromTrack
	} from '$lib/widgets/audio-player/ui/control-parts';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
	}

	let { class: className = '', size = 'icon', variant = 'outline' }: Props = $props();

	const chapterQuery = useDexie(
		async () => {
			const id = audioStore.currentTrack?.id;
			if (!id) return undefined;
			return await db.chapters.get(String(id));
		},
		() => undefined,
		() => [audioStore.currentTrack?.id]
	);

	let currentChapter = $derived(
		chapterQuery.data ||
			(audioStore.currentTrack ? downloadChapterFromTrack(audioStore.currentTrack) : undefined)
	);

	let currentVersion = $derived(downloadVersionFromTrack(audioStore.currentTrack));
</script>

{#if currentChapter}
	<Download chapter={currentChapter} version={currentVersion} class={className} {size} {variant} />
{/if}
