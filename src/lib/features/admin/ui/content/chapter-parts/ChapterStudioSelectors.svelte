<script lang="ts">
	import { formatDuration } from '$lib/shared/lib/utils';
	import { EntitySelect } from '$lib/shared/ui/select-field';
	import type { AdminAudioVersion, AdminChapterOption } from '../types';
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

	const chapterOptions = $derived(
		chapters.map((ch) => ({
			value: ch.id,
			label: `${ch.chapterNumber}: ${ch.title} (${formatDuration(ch.durationSeconds)})`
		}))
	);
	const versionOptions = $derived([
		{ value: 'default', label: 'Основная озвучка (default)' },
		...availableVersions.map((ver) => ({
			value: ver.versionId,
			label: studioVersionLabel(ver.versionId, audioVersions)
		}))
	]);
</script>

<div class="grid gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 sm:grid-cols-2">
	<label class="space-y-1 text-xs">
		<span class="font-medium text-muted-foreground">Глава</span>
		<EntitySelect
			width="full"
			value={selectedChapterId}
			options={chapterOptions}
			ariaLabel="Глава"
			onValueChange={(value) => (selectedChapterId = value)}
		/>
	</label>

	<label class="space-y-1 text-xs">
		<span class="font-medium text-muted-foreground">Версия озвучки</span>
		<EntitySelect
			width="full"
			value={selectedVersionId}
			options={versionOptions}
			ariaLabel="Версия озвучки"
			onValueChange={(value) => (selectedVersionId = value)}
		/>
	</label>
</div>
