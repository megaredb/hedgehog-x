<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import { db } from '$lib/features/offline-db';
	import Download from '$lib/features/downloads/ui/Download.svelte';
	import { useDexie } from '$lib/features/offline-db/useLiveQuery.svelte';
	import type { ButtonSize, ButtonVariant } from '$lib/shared/ui/button/index.js';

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
			(audioStore.currentTrack
				? {
						id: String(audioStore.currentTrack.id),
						volumeId: String(audioStore.currentTrack.volumeId ?? ''),
						chapterNumber: 0,
						title: audioStore.currentTrack.title ?? '',
						audioUrl: audioStore.currentTrack.url,
						durationSeconds: audioStore.currentTrack.duration ?? 0,
						likesCount: 0
					}
				: undefined)
	);

	let currentVersion = $derived.by(() => {
		const track = audioStore.currentTrack;
		if (!track || !track.versionId || track.versionId === 'default') return undefined;
		return {
			versionId: track.versionId,
			title: track.title ?? '',
			audioUrl: track.url,
			durationSeconds: track.duration ?? 0
		};
	});
</script>

{#if currentChapter}
	<Download chapter={currentChapter} version={currentVersion} class={className} {size} {variant} />
{/if}
