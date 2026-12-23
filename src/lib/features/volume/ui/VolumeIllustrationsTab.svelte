<script lang="ts">
	import {
		db,
		type OfflineChapter,
		type OfflineIllustration,
		type OfflineProgress
	} from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db/useLiveQuery.svelte';
	import ImageLightbox from '$lib/features/media/MediaLightbox.svelte';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { Switch } from '$lib/shared/ui/switch';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import MomentSubmissionModal from '$lib/features/moments/ui/MomentSubmissionModal.svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Clock, Eye, Image as ImageIcon, Lock, ZoomIn } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player/model/audio-store.svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import { isBroadcastProgressKey, splitAudioVersionKey } from '$lib/entities/audio';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import {
		illustrationChapterIds,
		illustrationUnlockSeconds,
		isIllustrationTimingLocked,
		type ChapterProgressSnapshot
	} from '$lib/entities/volume';

	interface Props {
		volumeId: string;
		chapters?: OfflineChapter[];
		illustrations?: OfflineIllustration[];
		selectedVersionId?: string;
		canSubmitTimecodes?: boolean;
		timings?: Array<{
			chapterId: string;
			versionId?: string;
			illustrationId: string;
			showAtSeconds: number;
			title?: string;
		}>;
		serverProgress?: Array<{
			chapterId: string;
			versionId: string;
			progressSeconds: number;
			isCompleted: boolean | null;
		}>;
	}

	let {
		volumeId,
		chapters = [],
		illustrations = [],
		selectedVersionId = 'default',
		canSubmitTimecodes = false,
		timings = [],
		serverProgress = []
	}: Props = $props();

	const illustrationsQuery = useDexie(
		() => db.illustrations.where('volumeId').equals(volumeId).sortBy('sortOrder'),
		() => [] as OfflineIllustration[],
		() => [volumeId]
	);

	const effectiveIllustrations = $derived(
		illustrationsQuery.data.length > 0 ? illustrationsQuery.data : illustrations
	);

	const versionTimings = $derived.by(() => {
		const active = selectedVersionId || 'default';
		const hasCustomVersionByChapter = new SvelteSet<string>();
		for (const t of timings) {
			if ((t.versionId ?? 'default') === active && active !== 'default') {
				hasCustomVersionByChapter.add(t.chapterId);
			}
		}
		return timings.filter((t) => {
			const tv = t.versionId ?? 'default';
			if (hasCustomVersionByChapter.has(t.chapterId)) return tv === active;
			return tv === 'default';
		});
	});

	let selectedIllustration = $state<OfflineIllustration | null>(null);
	let isLightboxOpen = $state(false);
	let showAllIllustrations = $state(false);
	let proposeModalOpen = $state(false);
	let proposeIllustrationId = $state<string | null>(null);
	const revealedIds = new SvelteSet<string>();

	const progressQuery = useDexie(
		() => db.progress.toArray(),
		() => [] as OfflineProgress[],
		() => []
	);

	const progressByChapterId = $derived.by(() => {
		const map = new SvelteMap<string, ChapterProgressSnapshot>();
		const merge = (chapterId: string, seconds: number, completed: boolean) => {
			if (!chapterId) return;
			const prev = map.get(chapterId);
			map.set(chapterId, {
				progressSeconds: Math.max(prev?.progressSeconds ?? 0, seconds),
				isCompleted: Boolean(prev?.isCompleted || completed)
			});
		};

		for (const saved of serverProgress) {
			if (saved.isCompleted || saved.progressSeconds > 0) {
				merge(saved.chapterId, saved.progressSeconds, Boolean(saved.isCompleted));
			}
		}
		for (const saved of progressQuery.data) {
			if (saved.broadcastId || isBroadcastProgressKey(saved.chapterId)) continue;
			if (!saved.isCompleted && saved.progressSeconds <= 0) continue;
			const baseId = saved.baseChapterId ?? splitAudioVersionKey(saved.chapterId).chapterId;
			merge(baseId, saved.progressSeconds, Boolean(saved.isCompleted));
		}
		const currentChapterId = !audioStore.currentTrack?.broadcastId
			? String(audioStore.currentTrack?.id ?? '')
			: '';
		if (currentChapterId && (audioStore.currentTime > 0 || audioStore.isPlaying)) {
			merge(currentChapterId, audioStore.currentTime, false);
		}
		return map;
	});

	const chapterById = $derived(new Map(chapters.map((chapter) => [chapter.id, chapter])));

	const illustrationGroups = $derived.by(() => {
		const groups = new SvelteMap<
			string,
			{ key: string; title: string; items: OfflineIllustration[] }
		>();
		const ungrouped: OfflineIllustration[] = [];

		for (const item of effectiveIllustrations) {
			const ids = illustrationChapterIds(item.id, versionTimings);
			const chapter = chapters.find((candidate) => ids.includes(candidate.id));
			if (!chapter) {
				ungrouped.push(item);
				continue;
			}
			const group = groups.get(chapter.id) ?? {
				key: chapter.id,
				title: /^Глава\s/i.test(chapter.title)
					? chapter.title
					: strings.volume.illustrationsChapterHeading(chapter.chapterNumber, chapter.title),
				items: []
			};
			group.items.push(item);
			groups.set(chapter.id, group);
		}

		const ordered = [...groups.values()].sort(
			(a, b) =>
				(chapterById.get(a.key)?.chapterNumber ?? 0) - (chapterById.get(b.key)?.chapterNumber ?? 0)
		);
		if (ungrouped.length > 0) {
			ordered.push({
				key: 'volume',
				title: strings.volume.illustrationsVolumeHeading,
				items: ungrouped
			});
		}
		return ordered;
	});

	function isTimingLocked(item: OfflineIllustration): boolean {
		return isIllustrationTimingLocked(item.id, versionTimings, progressByChapterId);
	}

	function isLocked(item: OfflineIllustration): boolean {
		if (showAllIllustrations || revealedIds.has(item.id)) return false;
		return isTimingLocked(item);
	}

	function lockLabel(item: OfflineIllustration): string {
		const sec = illustrationUnlockSeconds(item.id, versionTimings);
		if (sec != null && sec > 0) return strings.volume.spoilerWithTime(formatDuration(sec));
		return strings.volume.spoilerChapter;
	}

	function linkedMomentsFor(item: OfflineIllustration) {
		return versionTimings.filter(
			(timing) => timing.illustrationId === item.id && Boolean(timing.title?.trim())
		);
	}

	function openProposeTiming(event: MouseEvent, item: OfflineIllustration) {
		event.stopPropagation();
		proposeIllustrationId = item.id;
		proposeModalOpen = true;
	}

	function handleIllustrationClick(item: OfflineIllustration) {
		if (isLocked(item)) {
			revealedIds.add(item.id);
			return;
		}
		selectedIllustration = item;
		isLightboxOpen = true;
	}
</script>

<div class="py-2">
	{#if illustrationsQuery.isLoading && effectiveIllustrations.length === 0}
		<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
			{#each Array.from({ length: 6 }, (_, k) => k) as idx (idx)}
				<div class="space-y-2">
					<Skeleton class="aspect-3/4 w-full rounded-2xl" />
					<Skeleton class="mx-auto h-4 w-3/4" />
				</div>
			{/each}
		</div>
	{:else if effectiveIllustrations.length === 0}
		<div
			class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-muted/20 p-12 text-center"
		>
			<ImageIcon class="mb-3 h-10 w-10 text-muted-foreground/60" />
			<h3 class="text-base font-semibold text-foreground">
				{strings.volume.illustrationsEmptyTitle}
			</h3>
			<p class="mt-1 max-w-sm text-xs text-muted-foreground">
				{strings.volume.illustrationsEmptyDesc}
			</p>
		</div>
	{:else}
		<label
			class="mb-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/60 px-4 py-3 text-xs"
		>
			<div class="flex items-center gap-2">
				<Eye class="h-4 w-4 text-primary" />
				<div>
					<p class="font-semibold">
						{showAllIllustrations
							? strings.volume.hideSpoilersBtn
							: strings.volume.showAllIllustrationsBtn}
					</p>
					<p class="text-[11px] text-muted-foreground">
						{strings.volume.spoilersHint}
					</p>
				</div>
			</div>
			<Switch
				checked={showAllIllustrations}
				onCheckedChange={(checked) => {
					showAllIllustrations = checked;
					if (!checked) revealedIds.clear();
				}}
				aria-label={strings.volume.showAllIllustrationsBtn}
			/>
		</label>

		<div class="space-y-8">
			{#each illustrationGroups as group (group.key)}
				<section>
					<h3 class="mb-3 text-sm font-semibold text-foreground">{group.title}</h3>
					<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
						{#each group.items as ill (ill.id)}
							{@const locked = isLocked(ill)}
							{@const linkedMoments = linkedMomentsFor(ill)}
							<div
								role="button"
								tabindex="0"
								onclick={() => handleIllustrationClick(ill)}
								onkeydown={(e) => {
									if (e.key === 'Enter' || e.key === ' ') {
										e.preventDefault();
										handleIllustrationClick(ill);
									}
								}}
								title={locked ? strings.volume.clickToRevealSpoiler : strings.volume.clickToZoom}
								class="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-border/60 bg-card text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
							>
								<div class="relative aspect-3/4 w-full overflow-hidden bg-muted">
									<BlurhashImage
										src={ill.imageUrl}
										blurhash={ill.blurhash}
										alt={ill.caption || strings.broadcasts.illustrationFallback}
										class="absolute inset-0 transition-all duration-300 {locked
											? 'scale-105 blur-xl'
											: ''}"
										imgClass="transition-transform duration-500 group-hover:scale-105"
										loading="lazy"
									/>
									{#if !locked}
										<div
											class="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
										>
											<div
												class="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md"
											>
												<ZoomIn class="h-3.5 w-3.5" />
												<span>{strings.broadcasts.zoomInLabel}</span>
											</div>
										</div>
									{:else}
										<div
											class="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/25 p-3 text-center"
										>
											<div
												class="flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-[10px] font-semibold text-white backdrop-blur-md"
											>
												<Lock class="h-3 w-3" />
												<span>{lockLabel(ill)}</span>
											</div>
											<span
												class="rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] text-white/85 opacity-90 transition-opacity group-hover:opacity-100"
											>
												{strings.volume.clickToOpen}
											</span>
										</div>
									{/if}
								</div>
								{#if ill.caption || linkedMoments.length > 0 || canSubmitTimecodes}
									<div class="space-y-1.5 p-3">
										{#if ill.caption}
											<p
												class="line-clamp-2 text-xs leading-snug font-medium text-foreground {locked
													? 'blur-[5px] select-none'
													: ''}"
											>
												{ill.caption}
											</p>
										{/if}
										{#if linkedMoments.length > 0}
											<ul class="space-y-1">
												{#each linkedMoments as moment (`${moment.chapterId}:${moment.showAtSeconds}:${moment.title}`)}
													<li
														class="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground"
													>
														<span class="shrink-0 font-mono text-[10px] text-primary tabular-nums">
															{formatDuration(moment.showAtSeconds)}
														</span>
														<span
															class="line-clamp-2 min-w-0 flex-1 {locked
																? 'blur-[5px] select-none'
																: ''}"
														>
															{moment.title}
														</span>
													</li>
												{/each}
											</ul>
										{/if}
										{#if canSubmitTimecodes && chapters.length > 0}
											<Button
												type="button"
												variant="outline"
												size="sm"
												class="h-7 w-full gap-1 text-[11px]"
												onclick={(e) => openProposeTiming(e, ill)}
											>
												<Clock class="h-3 w-3" />
												Предложить таймкод
											</Button>
										{/if}
									</div>
								{/if}
							</div>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/if}
</div>

{#if selectedIllustration}
	<ImageLightbox
		bind:open={isLightboxOpen}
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
		illustrations={effectiveIllustrations}
	/>
{/if}
