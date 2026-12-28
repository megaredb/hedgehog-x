<script lang="ts">
	import { Label } from '$lib/shared/ui/label';
	import { EntitySelect } from '$lib/shared/ui/select-field';
	import type { OfflineChapter } from '$lib/features/offline-db';
	import { groupMomentChapters } from './moment-submission';

	let {
		chapters,
		volumeTitles,
		value = $bindable(''),
		onValueChange
	}: {
		chapters: OfflineChapter[];
		volumeTitles: Record<string, string>;
		value?: string;
		onValueChange?: (chapterId: string) => void;
	} = $props();

	const groups = $derived(groupMomentChapters(chapters, volumeTitles));
	const selectGroups = $derived(
		groups.map((group) => ({
			label: group.title ? `Том «${group.title}»` : 'Том',
			options: group.chapters.map((chapter) => ({
				value: chapter.id,
				label: `№${chapter.chapterNumber} · ${chapter.title}`
			}))
		}))
	);
	const selectedChapter = $derived(chapters.find((chapter) => chapter.id === value) ?? null);
	const selectedVolumeTitle = $derived(
		selectedChapter ? (volumeTitles[selectedChapter.volumeId] ?? '') : ''
	);

	function selectChapter(chapterId: string) {
		value = chapterId;
		onValueChange?.(chapterId);
	}
</script>

{#if chapters.length > 0}
	<div class="space-y-1.5">
		<Label for="moment-submit-chapter" class="text-xs">Том и глава</Label>
		<EntitySelect
			drawerClass="!z-[160]"
			drawerOverlayClass="z-[159]"
			width="full"
			id="moment-submit-chapter"
			{value}
			groups={selectGroups}
			placeholder="Выберите главу"
			onValueChange={selectChapter}
		/>
		{#if selectedChapter}
			<p class="text-[10px] text-muted-foreground">
				{selectedVolumeTitle ? `Том «${selectedVolumeTitle}» · ` : ''}{selectedChapter.title}
			</p>
		{/if}
	</div>
{/if}
