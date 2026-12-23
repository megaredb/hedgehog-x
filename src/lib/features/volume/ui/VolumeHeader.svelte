<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import { audioStore } from '$lib/features/audio-player/model/audio-store.svelte';
	import { invalidateVolumeStats, loadVolumeStats } from '$lib/features/services/volumeStats';
	import {
		db,
		type OfflineVolume,
		type OfflineChapter,
		type OfflineBook,
		type OfflineProgress
	} from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db/useLiveQuery.svelte';
	import ShareModal from '$lib/features/share/ui/ShareModal.svelte';
	import { extractAverageColor } from '$lib/shared/lib/utils';
	import {
		decimalHours,
		formatBytes,
		formatStatNumber,
		formatVolumeLabel
	} from '$lib/shared/lib/utils';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { isBroadcastProgressKey, splitAudioVersionKey } from '$lib/entities/audio';
	import { Button } from '$lib/shared/ui/button';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { Badge } from '$lib/shared/ui/badge';
	import ImageLightbox from '$lib/features/media/MediaLightbox.svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import ShareIcon from '$lib/features/share/ui/ShareIcon.svelte';
	import {
		XCircle,
		Download as DownloadIcon,
		ZoomIn,
		Music,
		Clock,
		Headphones,
		Heart,
		BookOpen,
		HardDrive,
		CheckCircle2,
		Trash2
	} from '@lucide/svelte';
	import { useDownloads } from '$lib/features/downloads/model/downloadManager.svelte';
	import {
		getProbedAudioSize,
		probeAudioSizesBatch
	} from '$lib/features/downloads/model/audioSizeProbe.svelte';

	interface Props {
		volume: OfflineVolume | undefined;
		chapters: OfflineChapter[];
		book?: OfflineBook;
		bookId?: string;
		isLoading?: boolean;
		chapterVersions?: Array<{
			chapterId: string;
			versionId: string;
			title: string;
			audioUrl: string;
			durationSeconds: number;
			audioSizeBytes?: number | null;
		}>;
		serverProgress?: Array<{
			chapterId: string;
			versionId: string;
			progressSeconds: number;
			isCompleted: boolean | null;
		}>;
	}

	let {
		volume,
		chapters,
		book,
		bookId,
		isLoading = false,
		chapterVersions = [],
		serverProgress = []
	}: Props = $props();

	const manager = useDownloads();
	let totalLikes = $state(0);
	let totalListenedSeconds = $state(0);
	let statsLoaded = $state(false);
	let showFullLikes = $state(false);
	let showFullTime = $state(false);

	$effect(() => {
		const volumeId = volume?.id;
		if (!volumeId) return;
		let cancelled = false;
		const load = async (force = false) => {
			const data = await loadVolumeStats(volumeId, { force });
			if (!data || cancelled) return;
			totalLikes = Number(data.likes ?? 0);
			totalListenedSeconds = Number(data.listenedSeconds ?? 0);
			statsLoaded = true;
		};
		void load();
		const onLikeChanged = (event: Event) => {
			const detail = (event as CustomEvent<{ liked?: boolean; volumeId?: string }>).detail;
			if (!detail || (detail.volumeId && detail.volumeId !== volumeId)) return;
			if (typeof detail.liked === 'boolean') {
				totalLikes = Math.max(0, totalLikes + (detail.liked ? 1 : -1));
			}
			invalidateVolumeStats(volumeId);
			window.setTimeout(() => void load(true), 900);
		};
		window.addEventListener('hedgehog:chapter-like-changed', onLikeChanged);
		return () => {
			cancelled = true;
			window.removeEventListener('hedgehog:chapter-like-changed', onLikeChanged);
		};
	});

	$effect(() => {
		const volumeId = volume?.id;
		if (!volumeId) return;
		const timer = window.setInterval(() => {
			if (audioStore.isPlaying && audioStore.currentTrack?.volumeId === volumeId) {
				// Wall-clock tick: statistics visibly advance every second while this
				// listener is playing, independent of provider timestamp granularity.
				totalListenedSeconds += 1;
			}
		}, 1000);
		return () => window.clearInterval(timer);
	});

	function compactNumber(value: number, full: boolean): string {
		if (full) return formatStatNumber(value);
		if (value >= 1_000_000)
			return `${formatStatNumber(value / 1_000_000)} ${strings.volume.statMillionShort}`;
		if (value >= 1000)
			return `${formatStatNumber(value / 1000)}${strings.volume.statThousandShort}`;
		return formatStatNumber(value);
	}

	function formatOverallTime(seconds: number, full: boolean): string {
		const safe = Math.max(0, Math.floor(seconds));
		if (safe < 60) return `${Math.floor(safe)} ${strings.volume.statSecShort}`;
		if (safe < 3600) return `${formatStatNumber(safe / 60)} ${strings.volume.statMinShort}`;
		const hours = decimalHours(safe);
		return `${compactNumber(hours, full)} ${strings.volume.statHourShort}`;
	}

	let isLightboxOpen = $state(false);
	let isShareModalOpen = $state(false);
	let isDownloadModalOpen = $state(false);
	let isDeleteVolumeModalOpen = $state(false);
	let isDeletingVolume = $state(false);
	let accentColor = $state('59 130 246');

	const targetBookId = $derived(book?.id || bookId || volume?.bookId);
	const liveBookQuery = useDexie(
		() => (targetBookId ? db.books.get(targetBookId) : Promise.resolve(undefined)),
		() => undefined,
		() => targetBookId
	);
	const activeBook = $derived(book ?? liveBookQuery.data);

	const isPlayingThisVolume = $derived(
		audioStore.isPlaying && audioStore.currentTrack?.volumeId === volume?.id
	);

	const isFullyDownloaded = $derived(
		chapters.length > 0 && chapters.every((c) => manager.isDownloaded(c.id))
	);

	const chapterIdSet = $derived(new Set(chapters.map((chapter) => chapter.id)));

	function isDownloadInVolume(download: {
		volumeId?: string;
		baseChapterId?: string;
		chapterId: string;
	}): boolean {
		return (
			download.volumeId === volume?.id ||
			chapterIdSet.has(download.baseChapterId ?? download.chapterId)
		);
	}

	const availableVersions = $derived.by(() => {
		const versions: Array<{ id: string; label: string }> = [
			{ id: 'default', label: strings.books.newVersionLabel }
		];
		for (const version of chapterVersions) {
			if (!version.versionId || versions.some((item) => item.id === version.versionId)) continue;
			versions.push({
				id: version.versionId,
				label: version.versionId === 'old' ? strings.books.oldVersionLabel : version.versionId
			});
		}
		return versions;
	});

	function downloadsForVersion(versionId: string) {
		return manager.downloads.filter(
			(download) => isDownloadInVolume(download) && (download.versionId ?? 'default') === versionId
		);
	}

	function downloadVersion(versionId: string) {
		if (!volume) return;
		if (versionId === 'default') {
			void manager.enqueueVolume(volume.id, chapters);
		} else {
			void manager.enqueueVolume(
				volume.id,
				chapters,
				versionId,
				chapterVersions.filter((version) => version.versionId === versionId)
			);
		}
		isDownloadModalOpen = false;
	}

	function openDownloadManager() {
		if (!volume) return;
		if (availableVersions.length <= 1) {
			if (isFullyDownloaded) {
				isDeleteVolumeModalOpen = true;
				return;
			}
			downloadVersion('default');
			return;
		}
		isDownloadModalOpen = true;
	}

	async function confirmDeleteVolumeDownloads() {
		if (!volume) return;
		isDeletingVolume = true;
		try {
			await manager.deleteVolume(volume.id);
			isDeleteVolumeModalOpen = false;
			isDownloadModalOpen = false;
		} finally {
			isDeletingVolume = false;
		}
	}

	function downloadAllVersions() {
		if (!volume) return;
		void manager.enqueueVolume(volume.id, chapters);
		for (const version of availableVersions) {
			if (version.id !== 'default') downloadVersion(version.id);
		}
		isDownloadModalOpen = false;
	}

	$effect(() => {
		const coverUrl = volume?.coverUrl;
		if (!coverUrl) return;
		let cancelled = false;
		extractAverageColor(resolveMediaUrl(coverUrl)).then((c) => {
			if (!cancelled) accentColor = c.rgbString;
		});
		return () => {
			cancelled = true;
		};
	});

	const progressQuery = useDexie(
		() => db.progress.toArray(),
		() => [] as OfflineProgress[],
		() => []
	);

	const totalDurationSeconds = $derived(
		chapters.reduce((sum, chapter) => sum + (chapter.durationSeconds || 0), 0)
	);

	function formatTotalDuration(seconds: number): string {
		if (!seconds || seconds <= 0) return '0 мин';
		const totalMins = Math.round(seconds / 60);
		const hours = Math.floor(totalMins / 60);
		const mins = totalMins % 60;
		if (hours <= 0) return `${Math.max(1, mins)} мин`;
		return mins > 0 ? `${hours} ч ${mins} мин` : `${hours} ч`;
	}

	$effect(() => {
		const missingUrls: string[] = [];
		for (const ch of chapters) {
			if (!ch.audioSizeBytes && ch.audioUrl) missingUrls.push(ch.audioUrl);
		}
		for (const v of chapterVersions) {
			if (!v.audioSizeBytes && v.audioUrl) missingUrls.push(v.audioUrl);
		}
		if (missingUrls.length > 0) {
			void probeAudioSizesBatch(missingUrls);
		}
	});

	function versionSizeBytes(versionId: string): number {
		if (versionId === 'default') {
			return chapters.reduce(
				(sum, ch) => sum + (ch.audioSizeBytes || getProbedAudioSize(ch.audioUrl) || 0),
				0
			);
		}
		return chapterVersions
			.filter((item) => item.versionId === versionId)
			.reduce(
				(sum, item) => sum + (item.audioSizeBytes || getProbedAudioSize(item.audioUrl) || 0),
				0
			);
	}

	const defaultVolumeSizeBytes = $derived(versionSizeBytes('default'));

	const listenedStats = $derived.by(() => {
		if (chapters.length === 0 || totalDurationSeconds <= 0) {
			return { percent: 0, completedChapters: 0 };
		}
		const bestByChapter = new SvelteMap<string, { seconds: number; completed: boolean }>();
		const merge = (chapterId: string, seconds: number, completed: boolean) => {
			const prev = bestByChapter.get(chapterId);
			bestByChapter.set(chapterId, {
				seconds: Math.max(prev?.seconds ?? 0, seconds),
				completed: Boolean(prev?.completed || completed)
			});
		};
		for (const p of serverProgress) {
			merge(p.chapterId, p.progressSeconds, Boolean(p.isCompleted));
		}
		for (const p of progressQuery.data) {
			if (p.broadcastId || isBroadcastProgressKey(p.chapterId)) continue;
			const baseId = p.baseChapterId ?? splitAudioVersionKey(p.chapterId).chapterId;
			merge(baseId, p.progressSeconds, Boolean(p.isCompleted));
		}
		let listenedSec = 0;
		let completedChapters = 0;
		for (const ch of chapters) {
			const entry = bestByChapter.get(ch.id);
			if (!entry) continue;
			if (entry.completed) {
				listenedSec += ch.durationSeconds || 0;
				completedChapters += 1;
			} else {
				listenedSec += Math.min(ch.durationSeconds || 0, Math.max(0, entry.seconds));
			}
		}
		return {
			percent: Math.min(100, Math.round((listenedSec / totalDurationSeconds) * 100)),
			completedChapters
		};
	});

	function handleShare() {
		isShareModalOpen = true;
	}
</script>

<svelte:head>
	{#if volume?.coverUrl}
		<link rel="preload" as="image" href={resolveMediaUrl(volume.coverUrl)} fetchpriority="high" />
	{/if}
</svelte:head>

<div
	class="relative mb-8 overflow-hidden rounded-3xl border bg-card p-6 shadow-sm transition-all duration-500 {isPlayingThisVolume
		? 'border-primary/40 shadow-md ring-1 ring-primary/20'
		: 'border-border/60'}"
	style="--vol-accent: {accentColor};"
>
	<!-- Soft radial background glow matching cover accent -->
	<div
		class="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full blur-3xl transition-opacity duration-700"
		style="background: radial-gradient(circle, rgb(var(--vol-accent) / 0.22) 0%, transparent 70%);"
	></div>

	<!-- Iridescent gradient and floating orbs while playing this volume -->
	{#if isPlayingThisVolume}
		<div
			class="volume-iridescent-bg pointer-events-none absolute inset-0 opacity-20 transition-opacity duration-1000 dark:opacity-30"
		></div>

		<div class="pointer-events-none absolute inset-0 overflow-hidden">
			<div
				class="volume-orb volume-orb-1"
				style="background: radial-gradient(circle, rgb(var(--vol-accent) / 0.45) 0%, transparent 70%);"
			></div>
			<div
				class="volume-orb volume-orb-2"
				style="background: radial-gradient(circle, rgba(236, 72, 153, 0.35) 0%, transparent 70%);"
			></div>
			<div
				class="volume-orb volume-orb-3"
				style="background: radial-gradient(circle, rgba(139, 92, 246, 0.35) 0%, transparent 70%);"
			></div>
		</div>
	{/if}

	<div
		class="relative z-10 flex flex-col items-center gap-6 text-center sm:flex-row sm:items-stretch sm:gap-7 sm:text-left"
	>
		<!-- Volume cover with animated gradient when playing -->
		<div class="group relative shrink-0">
			<!-- Animated iridescent aura while playing -->
			{#if isPlayingThisVolume}
				<div
					class="absolute -inset-1.5 scale-105 animate-pulse rounded-2xl opacity-90 blur-md transition-transform duration-500"
					style="background: linear-gradient(135deg, rgb(var(--vol-accent)), #ec4899, #8b5cf6, rgb(var(--vol-accent))); background-size: 300% 300%; animation: gradient-flow 4s ease infinite, pulse 3s infinite;"
				></div>
			{/if}

			{#if isLoading}
				<Skeleton class="aspect-2/3 w-36 rounded-2xl shadow-md sm:w-48" />
			{:else if volume?.coverUrl}
				<div
					role="button"
					tabindex="0"
					onclick={() => (isLightboxOpen = true)}
					onkeydown={(e) => {
						if (e.key === 'Enter' || e.key === ' ') {
							e.preventDefault();
							isLightboxOpen = true;
						}
					}}
					class="relative cursor-pointer overflow-hidden rounded-2xl shadow-lg transition-transform duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary {isPlayingThisVolume
						? 'scale-105 shadow-xl'
						: 'group-hover:scale-102'}"
					title={strings.volume.zoomCoverTitle}
				>
					<BlurhashImage
						src={volume.coverUrl}
						blurhash={volume.blurhash}
						alt={volume.title}
						width={320}
						height={480}
						loading="eager"
						fetchpriority="high"
						class="aspect-2/3 w-36 sm:w-48"
					/>
					<!-- Hover overlay with zoom icon -->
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

					<!-- Playing volume indicator -->
					{#if isPlayingThisVolume}
						<div
							class="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-md"
						>
							<Music class="h-3 w-3 animate-bounce text-primary" />
							<span>{strings.volume.playingUpper}</span>
						</div>
					{/if}
				</div>
			{/if}
		</div>

		<!-- Volume metadata -->
		<div class="flex flex-1 flex-col justify-between">
			<div>
				<div class="mb-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
					{#if volume?.badgeLabel}
						<Badge variant="outline" class="text-xs font-semibold">
							{volume.badgeLabel}
						</Badge>
					{/if}
					{#if volume?.status === 'completed'}
						<Badge
							variant="secondary"
							class="border-emerald-500/30 bg-emerald-500/15 text-xs text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
						>
							{strings.volume.statusFinished}
						</Badge>
					{:else}
						<Badge
							variant="secondary"
							class="border-amber-500/30 bg-amber-500/15 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300"
						>
							{strings.volume.statusOngoing}
						</Badge>
					{/if}
				</div>

				<h1 class="type-page-title text-foreground">
					{volume?.title || strings.common.loading}
				</h1>

				{#if volume?.description}
					<p class="mt-3 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
						{volume.description}
					</p>
				{/if}

				{#if !isLoading && chapters.length > 0}
					<div
						class="mt-4 grid grid-cols-2 gap-2 text-left sm:flex sm:flex-wrap sm:items-center sm:gap-2.5"
					>
						<div
							class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
						>
							<BookOpen class="h-3.5 w-3.5 shrink-0 text-primary" />
							<span class="font-semibold text-foreground">{chapters.length}</span>
							<span class="text-muted-foreground"
								>{pluralRu(chapters.length, ...strings.books.chapterForms)}</span
							>
						</div>
						<div
							class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
						>
							<Clock class="h-3.5 w-3.5 shrink-0 text-primary" />
							<span class="font-semibold text-foreground"
								>{formatTotalDuration(totalDurationSeconds)}</span
							>
						</div>
						<div
							class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
						>
							<CheckCircle2 class="h-3.5 w-3.5 shrink-0 text-emerald-500" />
							<span class="font-semibold text-foreground">{listenedStats.percent}%</span>
							<span class="text-muted-foreground">{strings.volume.listenedStatusLabel}</span>
						</div>
						<button
							type="button"
							class="flex min-h-11 items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs transition hover:border-primary/40 sm:min-h-0"
							onclick={() => (showFullLikes = !showFullLikes)}
							title={showFullLikes ? strings.volume.showCompactTitle : strings.volume.showFullTitle}
							aria-pressed={showFullLikes}
						>
							<!-- Visible label must stay inside the accessible name (WCAG 2.5.3). -->
							<span class="sr-only">{strings.volume.totalLikesSr}</span>
							<Heart class="h-3.5 w-3.5 shrink-0 text-rose-500" />
							<span class="font-semibold text-foreground">
								{statsLoaded ? compactNumber(totalLikes, showFullLikes) : '—'}
							</span>
							<span class="text-muted-foreground">
								{statsLoaded && !showFullLikes && totalLikes >= 1000
									? strings.volume.likeForms[2]
									: pluralRu(Math.floor(totalLikes), ...strings.volume.likeForms)}
							</span>
						</button>
						<button
							type="button"
							class="flex min-h-11 items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs transition hover:border-primary/40 sm:min-h-0"
							onclick={() => (showFullTime = !showFullTime)}
							title={strings.volume.totalListeningTimePrefix +
								(showFullTime
									? strings.volume.showCompactTitle.toLowerCase()
									: strings.volume.showFullTitle.toLowerCase()) +
								')'}
							aria-pressed={showFullTime}
						>
							<span class="sr-only">{strings.volume.totalListenedSr}</span>
							<Headphones class="h-3.5 w-3.5 shrink-0 text-primary" />
							<span class="font-semibold text-foreground">
								{statsLoaded ? formatOverallTime(totalListenedSeconds, showFullTime) : '—'}
							</span>
							<span class="text-muted-foreground">{strings.volume.listenedByListenersLabel}</span>
						</button>
						{#if defaultVolumeSizeBytes > 0}
							<div
								class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
							>
								<HardDrive class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
								<span class="font-semibold text-foreground"
									>{formatBytes(defaultVolumeSizeBytes)}</span
								>
							</div>
						{/if}
					</div>
				{/if}
			</div>

			<!-- Quick action panel -->
			<div class="mt-5 flex flex-wrap items-center justify-center gap-3 pt-1 sm:justify-start">
				<!-- Download all / Delete downloaded volume button -->
				{#if volume && chapters.length > 0}
					<Button
						variant="outline"
						size="sm"
						class="min-h-11 gap-1.5 shadow-sm sm:min-h-9 {isFullyDownloaded &&
						availableVersions.length <= 1
							? 'border-emerald-500/30 text-emerald-600 hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive dark:text-emerald-400'
							: ''}"
						onclick={openDownloadManager}
					>
						{#if isFullyDownloaded && availableVersions.length <= 1}
							<Trash2 class="h-4 w-4" />
							<span>
								{defaultVolumeSizeBytes > 0
									? strings.volume.deleteVolumeWithSize(formatBytes(defaultVolumeSizeBytes))
									: strings.volume.deleteDownloadedVolume}
							</span>
						{:else if isFullyDownloaded}
							<DownloadIcon class="h-4 w-4 text-emerald-600" />
							<span>{strings.volume.manageDownloadsBtn}</span>
						{:else}
							<DownloadIcon class="h-4 w-4" />
							<span>
								{defaultVolumeSizeBytes > 0
									? strings.volume.downloadVolumeWithSize(formatBytes(defaultVolumeSizeBytes))
									: strings.volume.downloadAllVolumeBtn}
							</span>
						{/if}
					</Button>
				{/if}

				<!-- Share button -->
				<Button
					variant="ghost"
					size="sm"
					class="min-h-11 gap-1.5 text-muted-foreground hover:text-foreground sm:min-h-9"
					onclick={handleShare}
					aria-label={strings.volume.shareVolumeAria}
				>
					<ShareIcon class="h-4 w-4" />
					<span>{strings.share.title}</span>
				</Button>
			</div>
		</div>
	</div>
</div>

<!-- Volume download manager -->
<BaseModal
	bind:open={isDownloadModalOpen}
	title={strings.volume.volumeDownloadsTitle}
	description={strings.volume.volumeDownloadsDesc}
	widthClass="sm:max-w-lg"
>
	<div class="space-y-3 py-2">
		{#each availableVersions as version (version.id)}
			{@const downloaded = downloadsForVersion(version.id)}
			{@const total =
				version.id === 'default'
					? chapters.length
					: chapterVersions.filter((item) => item.versionId === version.id).length}
			{@const sizeBytes = versionSizeBytes(version.id)}
			<div class="rounded-xl border border-border/60 p-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<p class="text-sm font-semibold">{version.label}</p>
						<p class="text-xs text-muted-foreground">
							{strings.volume.downloadedCountOfTotal(
								downloaded.filter((item) => item.status === 'downloaded').length,
								total
							)}
							{#if sizeBytes > 0}
								· {formatBytes(sizeBytes)}
							{/if}
						</p>
					</div>
					<div class="flex gap-2">
						<Button size="sm" variant="outline" onclick={() => downloadVersion(version.id)}>
							<DownloadIcon class="mr-1.5 h-3.5 w-3.5" />
							{strings.volume.downloadBtn}
						</Button>
						{#if downloaded.length > 0}
							<Button
								size="sm"
								variant="ghost"
								class="text-muted-foreground hover:text-destructive"
								onclick={() => void manager.deleteVolumeVersion(volume?.id ?? '', version.id)}
							>
								<XCircle class="mr-1.5 h-3.5 w-3.5" />
								{strings.common.delete}
							</Button>
						{/if}
					</div>
				</div>
			</div>
		{/each}
	</div>

	{#snippet footer()}
		<Button variant="outline" onclick={() => (isDownloadModalOpen = false)}
			>{strings.common.close}</Button
		>
		<Button variant="outline" onclick={downloadAllVersions}>{strings.volume.downloadAllBtn}</Button>
		{#if manager.downloads.some((item) => isDownloadInVolume(item) && item.status === 'downloaded')}
			<Button variant="destructive" onclick={() => (isDeleteVolumeModalOpen = true)}>
				{strings.downloads.deleteAllBtn}
			</Button>
		{/if}
	{/snippet}
</BaseModal>

<ConfirmModal
	bind:open={isDeleteVolumeModalOpen}
	title={strings.volume.deleteDownloadedVolumeTitle}
	description={volume
		? strings.volume.deleteDownloadedVolumeDesc(volume.title)
		: strings.volume.deleteDownloadedVolumeFallbackDesc}
	confirmLabel={strings.common.delete}
	cancelLabel={strings.common.cancel}
	destructive={true}
	confirming={isDeletingVolume}
	onConfirm={confirmDeleteVolumeDownloads}
	onCancel={() => (isDeleteVolumeModalOpen = false)}
/>

<!-- Lightbox modal for enlarged volume cover -->
{#if volume?.coverUrl}
	<ImageLightbox
		bind:open={isLightboxOpen}
		src={volume.coverUrl}
		alt={volume.title}
		caption="{volume.title} • {formatVolumeLabel(volume)}"
	/>
{/if}

<!-- Guest authorization modal on like attempt -->

<!-- Share modal for volume / chapter timestamp -->
<ShareModal
	bind:open={isShareModalOpen}
	book={activeBook}
	{volume}
	{chapters}
	currentChapterId={audioStore.currentTrack?.volumeId === volume?.id
		? String(audioStore.currentTrack?.id)
		: undefined}
	currentTime={audioStore.currentTrack?.volumeId === volume?.id ? audioStore.currentTime : 0}
/>

<style>
	@keyframes gradient-flow {
		0% {
			background-position: 0% 50%;
		}
		50% {
			background-position: 100% 50%;
		}
		100% {
			background-position: 0% 50%;
		}
	}

	@keyframes gradient-shimmer {
		0% {
			background-position: 0% 50%;
		}
		50% {
			background-position: 100% 50%;
		}
		100% {
			background-position: 0% 50%;
		}
	}

	@keyframes float-orb {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
		}
		50% {
			transform: translate(25px, -20px) scale(1.1);
		}
	}

	.volume-iridescent-bg {
		background: linear-gradient(
			-45deg,
			rgb(var(--vol-accent) / 0.3),
			rgba(236, 72, 153, 0.25),
			rgba(139, 92, 246, 0.25),
			rgba(59, 130, 246, 0.25),
			rgb(var(--vol-accent) / 0.3)
		);
		background-size: 100% 100%;
	}

	.volume-orb {
		position: absolute;
		border-radius: 9999px;
		filter: blur(20px);
		pointer-events: none;
	}

	@media (pointer: coarse), (prefers-reduced-motion: reduce) {
		.volume-orb {
			display: none;
		}
		.volume-iridescent-bg {
			animation: none;
		}
	}

	.volume-orb-1 {
		top: -20%;
		right: -10%;
		width: 260px;
		height: 260px;
		animation: float-orb 10s ease-in-out infinite;
	}

	.volume-orb-2 {
		bottom: -20%;
		left: 15%;
		width: 220px;
		height: 220px;
		animation: float-orb 14s ease-in-out infinite reverse;
	}

	.volume-orb-3 {
		top: 25%;
		right: 30%;
		width: 180px;
		height: 180px;
		animation: float-orb 8s ease-in-out infinite 2s;
	}
</style>
