<script lang="ts">
	import { Label } from '$lib/shared/ui/label';
	import type { OfflineChapter } from '$lib/features/offline-db';
	import { groupMomentChapters } from './moment-submission';

	let {
		chapters,
		volumeTitles,
		value = $bindable('')
	}: {
		chapters: OfflineChapter[];
		volumeTitles: Record<string, string>;
		value?: string;
	} = $props();

	const groups = $derived(groupMomentChapters(chapters, volumeTitles));
	const selectedChapter = $derived(chapters.find((chapter) => chapter.id === value) ?? null);
	const selectedVolumeTitle = $derived(
		selectedChapter ? (volumeTitles[selectedChapter.volumeId] ?? '') : ''
	);
</script>

{#if chapters.length > 0}
	<div class="space-y-1.5">
		<Label for="moment-submit-chapter" class="text-xs">Том и глава</Label>
		<select
			id="moment-submit-chapter"
			class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
			bind:value
		>
			{#each groups as group (group.id)}
				<optgroup label={group.title ? `Том «${group.title}»` : 'Том'}>
					{#each group.chapters as ch (ch.id)}
						<option value={ch.id}>№{ch.chapterNumber} · {ch.title}</option>
					{/each}
				</optgroup>
			{/each}
		</select>
		{#if selectedChapter}
			<p class="text-[10px] text-muted-foreground">
				{selectedVolumeTitle ? `Том «${selectedVolumeTitle}» · ` : ''}{selectedChapter.title}
			</p>
		{/if}
	</div>
{/if}
