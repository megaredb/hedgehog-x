<script lang="ts">
	import { formatDuration } from '$lib/shared/lib/utils';
	import type { AdminAudioVersion, AdminChapterOption } from '../types';
	import { chapterFieldSelectClass } from './chapter-styles';
	import { studioVersionLabel, type StudioVolumeTrack } from './chapter-timeline';

	interface Props {
		chapters: AdminChapterOption[];
		audioVersions: AdminAudioVersion[];
		availableVersions: StudioVolumeTrack[];
		selectedChapterId?: string;
		selectedVersionId?: string;
	}

	let {
		chapters,
		audioVersions,
		availableVersions,
		selectedChapterId = $bindable(''),
		selectedVersionId = $bindable('default')
	}: Props = $props();
</script>

<div class="grid gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 sm:grid-cols-2">
	<label class="space-y-1 text-xs">
		<span class="font-medium text-muted-foreground">Глава</span>
		<select class={chapterFieldSelectClass} bind:value={selectedChapterId}>
			{#each chapters as ch (ch.id)}
				<option value={ch.id}>
					{ch.chapterNumber}: {ch.title} ({formatDuration(ch.durationSeconds)})
				</option>
			{/each}
		</select>
	</label>

	<label class="space-y-1 text-xs">
		<span class="font-medium text-muted-foreground">Версия озвучки</span>
		<select class={chapterFieldSelectClass} bind:value={selectedVersionId}>
			<option value="default">Основная озвучка (default)</option>
			{#each availableVersions as ver (ver.id)}
				<option value={ver.versionId}>{studioVersionLabel(ver.versionId, audioVersions)}</option>
			{/each}
		</select>
	</label>
</div>
