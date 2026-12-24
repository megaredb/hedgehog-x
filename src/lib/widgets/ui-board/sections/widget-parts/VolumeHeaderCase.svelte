<script lang="ts">
	import {
		BookOpen,
		CheckCircle2,
		Clock,
		Download,
		HardDrive,
		Headphones,
		Heart,
		Music,
		Trash2
	} from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Progress } from '$lib/shared/ui/progress';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import ShareIcon from '$lib/features/share/ui/ShareIcon.svelte';
	import { strings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/plural';
	import { formatBytes, formatStatNumber } from '$lib/shared/lib/utils';

	/** Статичная композиция VolumeHeader: без Dexie-запросов, статистики и лайтбокса. */
	type VolumeState = 'default' | 'playing' | 'downloaded' | 'loading';

	let { state = 'default' }: { state?: VolumeState } = $props();

	const VOLUME = {
		title: 'Северный ветер',
		badge: 'Том 2',
		description:
			'Продолжение истории о путешественниках, которые учатся слышать друг друга сквозь шум большого города. Новые главы выходят каждую неделю.',
		chapters: 12,
		likes: 1245,
		listenedHours: 3.4,
		sizeLabel: formatBytes(512 * 1024 * 1024)
	};

	const isLoading = $derived(state === 'loading');
	const isPlaying = $derived(state === 'playing');
	const isDownloaded = $derived(state === 'downloaded');
	const isCompleted = $derived(state === 'downloaded');
	const listenedPercent = $derived(isPlaying ? 49 : 42);
</script>

<div class="volume-case" data-volume-state={state} inert>
	<div
		class="relative overflow-hidden rounded-3xl border bg-card p-6 shadow-sm transition-all duration-500 {isPlaying
			? 'border-primary/40 shadow-md ring-1 ring-primary/20'
			: 'border-border/60'}"
	>
		{#if !isLoading && isPlaying}
			<div
				class="pointer-events-none absolute inset-0 opacity-20 dark:opacity-30"
				style="background: linear-gradient(-45deg, rgba(59, 130, 246, 0.3), rgba(236, 72, 153, 0.25), rgba(139, 92, 246, 0.25), rgba(59, 130, 246, 0.3));"
			></div>
			<div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
				<div
					class="volume-orb volume-orb-1"
					style="background: radial-gradient(circle, rgba(96, 165, 250, 0.45) 0%, transparent 70%);"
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
		{#if !isLoading}
			<div
				class="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full blur-3xl transition-opacity duration-700"
				style="background: radial-gradient(circle, rgba(96, 165, 250, 0.22) 0%, transparent 70%);"
			></div>
		{/if}

		<div
			class="relative z-10 flex flex-col items-center gap-6 text-center sm:flex-row sm:items-stretch sm:gap-7 sm:text-left"
		>
			<!-- Обложка 2:3 -->
			<div class="group relative shrink-0">
				{#if isPlaying && !isLoading}
					<div
						class="absolute -inset-1.5 scale-105 rounded-2xl bg-gradient-to-br from-primary via-pink-500 to-violet-500 opacity-90 blur-md"
					></div>
				{/if}
				{#if isLoading}
					<Skeleton class="aspect-2/3 w-36 rounded-2xl shadow-md sm:w-48" />
				{:else}
					<div
						class="relative aspect-2/3 w-36 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-info-500 via-indigo-500 to-violet-600 shadow-lg transition-transform duration-500 sm:w-48 {isPlaying
							? 'scale-105 shadow-xl'
							: 'group-hover:scale-102'}"
						role="img"
						aria-label="Обложка тома «{VOLUME.title}»"
					>
						<span class="absolute -top-10 -right-10 h-36 w-36 rounded-full bg-white/15 blur-2xl"
						></span>
						<span
							class="absolute -bottom-12 -left-8 h-40 w-40 rounded-full bg-fuchsia-500/25 blur-2xl"
						></span>
						<span
							class="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90"
						>
							<span class="font-mono text-[10px] tracking-[0.3em] uppercase">HEDGEHOG.INC</span>
							<Music class="h-8 w-8" aria-hidden="true" />
							<span class="text-sm font-bold">{VOLUME.badge.toUpperCase()}</span>
						</span>
						{#if isPlaying}
							<div
								class="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-md"
							>
								<Music class="h-3 w-3 animate-bounce text-primary" aria-hidden="true" />
								<span>{strings.volume.playingUpper}</span>
							</div>
						{/if}
					</div>
				{/if}
			</div>

			<!-- Метаданные тома -->
			<div class="flex flex-1 flex-col justify-between">
				<div>
					<div class="mb-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
						{#if isLoading}
							<Skeleton class="h-5 w-16 rounded-4xl" />
							<Skeleton class="h-5 w-24 rounded-4xl" />
						{:else}
							<Badge variant="outline" class="text-xs font-semibold">{VOLUME.badge}</Badge>
							{#if isCompleted}
								<Badge
									variant="secondary"
									class="border-success-500/30 bg-success-500/15 text-xs text-success-700 dark:border-success-500/20 dark:bg-success-500/10 dark:text-success-300"
								>
									{strings.volume.statusFinished}
								</Badge>
							{:else}
								<Badge
									variant="secondary"
									class="border-warning-500/30 bg-warning-500/15 text-xs text-warning-800 dark:border-warning-500/20 dark:bg-warning-500/10 dark:text-warning-300"
								>
									{strings.volume.statusOngoing}
								</Badge>
							{/if}
						{/if}
					</div>

					{#if isLoading}
						<Skeleton class="h-9 w-72 max-w-full" />
						<div class="mt-3 space-y-2">
							<Skeleton class="h-3 w-full max-w-2xl" />
							<Skeleton class="h-3 w-3/4 max-w-xl" />
						</div>
					{:else}
						<h1 class="type-page-title text-foreground">{VOLUME.title}</h1>
						<p class="mt-3 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
							{VOLUME.description}
						</p>
					{/if}

					{#if isLoading}
						<div class="mt-4 flex flex-wrap gap-2">
							{#each [56, 88, 104, 92] as width (width)}
								<Skeleton class="h-8 rounded-xl" style="width: {width}px" />
							{/each}
						</div>
					{:else}
						<div
							class="mt-4 grid grid-cols-2 gap-2 text-left sm:flex sm:flex-wrap sm:items-center sm:gap-2.5"
						>
							<div
								class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
							>
								<BookOpen class="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
								<span class="font-semibold text-foreground">{VOLUME.chapters}</span>
								<span class="text-muted-foreground"
									>{pluralRu(VOLUME.chapters, ...strings.books.chapterForms)}</span
								>
							</div>
							<div
								class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
							>
								<Clock class="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
								<span class="font-semibold text-foreground">6 ч 40 мин</span>
							</div>
							<div
								class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
							>
								<CheckCircle2 class="h-3.5 w-3.5 shrink-0 text-success-500" aria-hidden="true" />
								<span class="font-semibold text-foreground">{listenedPercent}%</span>
								<span class="text-muted-foreground">{strings.volume.listenedStatusLabel}</span>
							</div>
							<div
								class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
							>
								<Heart class="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
								<span class="font-semibold text-foreground">{formatStatNumber(VOLUME.likes)}</span>
								<span class="text-muted-foreground"
									>{pluralRu(VOLUME.likes, ...strings.volume.likeForms)}</span
								>
							</div>
							<div
								class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
							>
								<Headphones class="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
								<span class="font-semibold text-foreground">
									{formatStatNumber(VOLUME.listenedHours)}
									{strings.volume.statHourShort}
								</span>
								<span class="text-muted-foreground">{strings.volume.listenedByListenersLabel}</span>
							</div>
							<div
								class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-background/60 px-3 py-1.5 text-xs backdrop-blur-xs"
							>
								<HardDrive class="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
								<span class="font-semibold text-foreground">{VOLUME.sizeLabel}</span>
							</div>
						</div>

						<div class="mt-4 max-w-md space-y-1.5 text-left">
							<div
								class="flex items-center justify-between gap-3 text-[11px] text-muted-foreground"
							>
								<span>Прослушано: <strong class="text-foreground">{listenedPercent}%</strong></span>
								<span class="truncate font-mono">
									{isPlaying ? 'Сейчас: глава 7 · 3:42 / 18:45' : '5 из 12 глав'}</span
								>
							</div>
							<Progress
								value={listenedPercent}
								max={100}
								class="h-2"
								aria-label="Прогресс прослушивания тома"
							/>
						</div>
					{/if}
				</div>

				<!-- Быстрые действия -->
				<div class="mt-5 flex flex-wrap items-center justify-center gap-3 pt-1 sm:justify-start">
					{#if isLoading}
						<Skeleton class="h-8 w-44 rounded-md" />
						<Skeleton class="h-8 w-28 rounded-md" />
					{:else}
						{#if isDownloaded}
							<Button
								variant="outline"
								size="sm"
								class="min-h-11 gap-1.5 border-success-500/30 text-success-600 shadow-sm hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive sm:min-h-9 dark:text-success-400"
							>
								<Trash2 class="h-4 w-4" aria-hidden="true" />
								<span>{strings.volume.deleteVolumeWithSize(VOLUME.sizeLabel)}</span>
							</Button>
						{:else}
							<Button variant="outline" size="sm" class="min-h-11 gap-1.5 shadow-sm sm:min-h-9">
								<Download class="h-4 w-4" aria-hidden="true" />
								<span>{strings.volume.downloadVolumeWithSize(VOLUME.sizeLabel)}</span>
							</Button>
						{/if}
						<Button
							variant="ghost"
							size="sm"
							class="min-h-11 gap-1.5 text-muted-foreground hover:text-foreground sm:min-h-9"
						>
							<ShareIcon class="h-4 w-4" />
							<span>{strings.share.title}</span>
						</Button>
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>

<style>
	.volume-case {
		width: 100%;
	}
	.volume-orb {
		position: absolute;
		border-radius: 9999px;
		filter: blur(20px);
		pointer-events: none;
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
	@keyframes float-orb {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
		}
		50% {
			transform: translate(25px, -20px) scale(1.1);
		}
	}
	@media (pointer: coarse), (prefers-reduced-motion: reduce) {
		.volume-orb {
			display: none;
		}
	}
</style>
