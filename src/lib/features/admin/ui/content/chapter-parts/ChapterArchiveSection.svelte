<script lang="ts">
	import { Archive, Plus, X } from '@lucide/svelte';
	import { Alert } from '$lib/shared/ui/alert';
	import { Button } from '$lib/shared/ui/button';
	import { adminStrings } from '$lib/shared/constants';
	import type { AdminArchiveTrack, AdminAudioVersion, AdminChapter } from '../types';
	import { buildVersionLabelMap, chapterVersionLabel } from './chapter-dialog';
	import ChapterArchiveAddForm from './ChapterArchiveAddForm.svelte';
	import ChapterArchiveTrack from './ChapterArchiveTrack.svelte';

	interface Props {
		chapter: AdminChapter;
		tracks: AdminArchiveTrack[];
		audioVersions: AdminAudioVersion[];
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let { chapter, tracks, audioVersions, onToast }: Props = $props();

	let showArchiveForm = $state(false);
	let archiveError = $state('');

	const versionLabels = $derived(buildVersionLabelMap(audioVersions));
</script>

<div class="space-y-3 border-t border-border/50 pt-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<p class="flex items-center gap-1.5 text-sm font-semibold">
				<Archive class="h-4 w-4 text-warning-500" />
				{adminStrings.chapterArchiveTitle}
				<span class="font-mono text-xs text-muted-foreground">({tracks.length})</span>
			</p>
			<p class="mt-0.5 text-[11px] text-muted-foreground">
				{adminStrings.chapterArchiveHint}
			</p>
		</div>
		<Button
			size="sm"
			variant={showArchiveForm ? 'secondary' : 'outline'}
			class="gap-1.5"
			onclick={() => (showArchiveForm = !showArchiveForm)}
		>
			{#if showArchiveForm}
				<X class="h-3.5 w-3.5" />
				{adminStrings.chapterArchiveHideForm}
			{:else}
				<Plus class="h-3.5 w-3.5" />
				{adminStrings.chapterArchiveAddVersionBtn}
			{/if}
		</Button>
	</div>

	{#if archiveError}
		<Alert variant="error" class="rounded-lg p-3 text-destructive">{archiveError}</Alert>
	{/if}

	{#if tracks.length === 0}
		<p
			class="rounded-lg border border-dashed border-border/60 px-3 py-5 text-center text-xs text-muted-foreground"
		>
			{adminStrings.chapterArchiveEmpty}
		</p>
	{:else}
		<ul class="space-y-3">
			{#each tracks as track (track.id)}
				<ChapterArchiveTrack
					{track}
					currentAudioUrl={chapter.audioUrl}
					versionLabel={chapterVersionLabel(track.versionId, versionLabels)}
					{onToast}
					onError={(message) => (archiveError = message)}
				/>
			{/each}
		</ul>
	{/if}

	<ChapterArchiveAddForm
		open={showArchiveForm}
		{chapter}
		{audioVersions}
		{onToast}
		onError={(message) => (archiveError = message)}
		onClose={() => (showArchiveForm = false)}
	/>
</div>
