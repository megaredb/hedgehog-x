<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { Clock } from '@lucide/svelte';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import type {
		AdminAudioVersion,
		AdminChapterMoment,
		AdminChapterOption,
		AdminIllustration
	} from '$lib/features/admin/ui/content/types';
	import {
		activeChapterTrack,
		chapterVersionTracks,
		filterChapterMoments,
		momentDeleteDescription,
		resolveStudioChapterSelection,
		resolveStudioVersionSelection,
		studioAudioSrc,
		studioChapterDuration,
		ChapterStudioSelectors,
		ChapterStudioPlayer,
		ChapterStudioQuickAdd,
		ChapterMomentRow,
		type ChapterStudioPlayerApi,
		type StudioVolumeTrack
	} from '$lib/features/admin/ui/content/chapter-parts';

	type VolumeTrackRow = StudioVolumeTrack;

	interface Props {
		chapters: AdminChapterOption[];
		volumeTracks: VolumeTrackRow[];
		audioVersions: AdminAudioVersion[];
		illustrations: AdminIllustration[];
		moments: AdminChapterMoment[];
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let { chapters, volumeTracks, audioVersions, illustrations, moments, onToast }: Props = $props();

	let selectedChapterId = $state(untrack(() => chapters[0]?.id ?? ''));
	let selectedVersionId = $state('default');
	let currentTime = $state(0);
	let effectiveDuration = $state(0);
	let playerApi = $state<ChapterStudioPlayerApi | null>(null);

	$effect(() => {
		const next = resolveStudioChapterSelection(chapters, selectedChapterId);
		if (next !== selectedChapterId) selectedChapterId = next;
	});

	const selectedChapter = $derived(chapters.find((c) => c.id === selectedChapterId) ?? null);
	const availableChapterVersions = $derived(chapterVersionTracks(volumeTracks, selectedChapterId));

	$effect(() => {
		const next = resolveStudioVersionSelection(availableChapterVersions, selectedVersionId);
		if (next !== selectedVersionId) selectedVersionId = next;
	});

	const activeTrack = $derived(activeChapterTrack(availableChapterVersions, selectedVersionId));
	const audioSrc = $derived(studioAudioSrc(activeTrack, selectedChapter));
	const chapterDuration = $derived(studioChapterDuration(activeTrack, selectedChapter));
	const filteredMoments = $derived(
		filterChapterMoments(moments, selectedChapterId, selectedVersionId)
	);
	const playerResetKey = $derived(`${selectedChapterId}:${selectedVersionId}`);

	// Inline edit drafts, kept across list updates and version switches
	let titleDrafts = $state<Record<string, string>>({});
	let timeDrafts = $state<Record<string, number>>({});
	let illDrafts = $state<Record<string, string>>({});

	function draftTitle(m: AdminChapterMoment): string {
		return titleDrafts[m.id] ?? m.title;
	}
	function draftTime(m: AdminChapterMoment): number {
		return timeDrafts[m.id] ?? Math.round(m.timestampSeconds);
	}
	function draftIllustrationId(m: AdminChapterMoment): string {
		return illDrafts[m.id] ?? m.illustrationId ?? '';
	}

	const illustrationById = $derived(new Map(illustrations.map((i) => [i.id, i] as const)));

	function seekTo(seconds: number) {
		playerApi?.seekTo(seconds);
	}

	// Delete confirm
	let deleteTarget = $state<AdminChapterMoment | null>(null);
	let deleteConfirmOpen = $state(false);
	let deleteForm = $state<HTMLFormElement | null>(null);

	function requestDelete(moment: AdminChapterMoment) {
		deleteTarget = moment;
		deleteConfirmOpen = true;
	}

	function confirmDelete() {
		deleteConfirmOpen = false;
		deleteForm?.requestSubmit();
	}

	const momentDeleteEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'success') {
				deleteTarget = null;
				await preserveScroll(() => update({ reset: false }));
				onToast('success', 'Момент удалён');
			} else {
				onToast('error', 'Не удалось удалить момент');
			}
		};
	};
</script>

<div class="space-y-4">
	{#if chapters.length === 0}
		<p class="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
			Сначала добавьте хотя бы одну главу в этом томе.
		</p>
	{:else}
		<ChapterStudioSelectors
			{chapters}
			{audioVersions}
			availableVersions={availableChapterVersions}
			bind:selectedChapterId
			bind:selectedVersionId
		/>

		<Card class="gap-3 p-4">
			<ChapterStudioPlayer
				src={audioSrc}
				{chapterDuration}
				moments={filteredMoments}
				resetKey={playerResetKey}
				bind:currentTime
				bind:effectiveDuration
				onready={(api) => (playerApi = api)}
			/>
			<ChapterStudioQuickAdd
				chapterId={selectedChapterId}
				versionId={selectedVersionId}
				{currentTime}
				{effectiveDuration}
				{illustrations}
				{onToast}
			/>
		</Card>

		{#if filteredMoments.length === 0}
			<Empty>
				<EmptyMedia variant="icon"><Clock class="h-6 w-6" aria-hidden="true" /></EmptyMedia>
				<EmptyHeader>
					<EmptyTitle>В этой главе пока нет моментов</EmptyTitle>
					<EmptyDescription>
						Включите воспроизведение выше и нажмите «Момент» или «Привязать иллюстрацию».
					</EmptyDescription>
				</EmptyHeader>
			</Empty>
		{:else}
			<div class="space-y-2">
				{#each filteredMoments as moment (moment.id)}
					<ChapterMomentRow
						{moment}
						illustration={moment.illustrationId
							? illustrationById.get(moment.illustrationId)
							: undefined}
						{illustrations}
						{effectiveDuration}
						titleDraft={draftTitle(moment)}
						timeDraft={draftTime(moment)}
						illustrationDraft={draftIllustrationId(moment)}
						onTitleInput={(value) => (titleDrafts[moment.id] = value)}
						onTimeChange={(value) => (timeDrafts[moment.id] = value)}
						onIllustrationChange={(value) => (illDrafts[moment.id] = value)}
						onSeek={seekTo}
						onDelete={requestDelete}
						{onToast}
					/>
				{/each}
			</div>
		{/if}
	{/if}
</div>

<form
	bind:this={deleteForm}
	method="POST"
	action="?/momentDelete"
	use:enhance={momentDeleteEnhance}
	class="hidden"
>
	<input type="hidden" name="id" value={deleteTarget?.id ?? ''} />
</form>

<ConfirmModal
	bind:open={deleteConfirmOpen}
	title="Удалить момент?"
	description={deleteTarget ? momentDeleteDescription(deleteTarget) : ''}
	confirmLabel="Удалить"
	cancelLabel="Отмена"
	destructive={true}
	onConfirm={confirmDelete}
	onCancel={() => {
		deleteConfirmOpen = false;
		deleteTarget = null;
	}}
/>
