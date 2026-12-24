<script lang="ts">
	import { Check, Download, Heart, Loader2, MessageSquare, Pause } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { formatDuration, formatStatNumber } from '$lib/shared/lib/utils';

	/** Строка главы по разметке VolumeChaptersTab; статичный showcase без audioStore. */
	type ChapterRowState = 'default' | 'progress' | 'done' | 'disabled';

	let {
		state = 'default',
		chapterNumber,
		title,
		durationSeconds,
		progressSeconds = 0,
		progressPercent = 0,
		likes = 0,
		liked = false,
		buffering = false
	}: {
		state?: ChapterRowState;
		chapterNumber: number;
		title: string;
		durationSeconds: number;
		progressSeconds?: number;
		progressPercent?: number;
		likes?: number;
		liked?: boolean;
		buffering?: boolean;
	} = $props();

	const isCurrent = $derived(state === 'progress');
	const isDone = $derived(state === 'done');
	const isDisabled = $derived(state === 'disabled');
	const playLabel = $derived(
		isCurrent
			? strings.volume.pauseChapterAria(chapterNumber, title)
			: strings.volume.playChapterAria(chapterNumber, title)
	);
</script>

<li class="relative">
	<div
		class="group relative flex touch-pan-y flex-col gap-1 p-3.5 transition-colors select-none sm:flex-row sm:items-center sm:justify-between {isCurrent
			? 'bg-primary/5'
			: isDisabled
				? 'cursor-not-allowed opacity-50 grayscale'
				: 'hover:bg-muted/30'}"
	>
		{#if (isCurrent || isDone) && progressPercent > 0}
			<div
				class="pointer-events-none absolute inset-y-0 left-0 transition-all duration-150 {isCurrent
					? 'bg-primary/10'
					: 'bg-primary/5'}"
				style="width: {progressPercent}%;"
			></div>
		{/if}

		<div class="relative z-10 flex min-w-0 flex-1 items-center gap-3.5">
			<button
				type="button"
				disabled={isDisabled}
				aria-label={playLabel}
				class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-all duration-200 {isCurrent
					? 'scale-105 bg-primary text-primary-foreground shadow-sm'
					: isDisabled
						? 'bg-muted text-muted-foreground'
						: 'bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground'}"
			>
				{#if isCurrent && buffering}
					<Loader2 class="h-4 w-4 animate-spin" aria-hidden="true" />
				{:else if isCurrent}
					<Pause class="h-4 w-4 fill-current" aria-hidden="true" />
				{:else}
					<span>{chapterNumber}</span>
				{/if}
			</button>

			<div class="min-w-0 flex-1 pr-2">
				<h2
					class="line-clamp-2 text-sm leading-snug font-medium transition-colors {isCurrent
						? 'font-bold text-primary'
						: 'text-foreground'}"
				>
					{title}
					{#if isDisabled}
						<span
							class="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
						>
							{strings.volume.notDownloadedBadge}
						</span>
					{/if}
				</h2>

				<div class="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
					{#if isCurrent}
						<span class="font-mono font-semibold text-primary">
							{formatDuration(progressSeconds)} / {formatDuration(durationSeconds)}
						</span>
					{:else if isDone}
						<span
							class="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400"
						>
							<Check class="h-3 w-3" aria-hidden="true" />
							<span>{strings.volume.completedLabel}</span>
						</span>
					{:else}
						<span class="font-mono">{formatDuration(durationSeconds)}</span>
					{/if}
				</div>
			</div>
		</div>

		<div
			class="relative z-10 flex items-center gap-1 self-end pl-14 sm:shrink-0 sm:gap-2 sm:self-auto sm:pl-2"
		>
			<Button
				variant="ghost"
				size="sm"
				disabled={isDisabled}
				class="h-8 min-w-0 gap-1 px-2 text-xs transition-colors {liked
					? 'text-rose-500 hover:text-rose-600'
					: 'text-muted-foreground hover:text-foreground'}"
				title={liked ? strings.volume.removeLikeTitle : strings.volume.addLikeTitle}
				aria-label={(liked
					? strings.volume.removeLikeAria(title)
					: strings.volume.addLikeAria(title)) + ` ${formatStatNumber(likes)}`}
			>
				<Heart
					class="h-3.5 w-3.5 {liked ? 'fill-rose-500 text-rose-500' : ''}"
					aria-hidden="true"
				/>
				<span class="font-medium">{formatStatNumber(likes)}</span>
			</Button>
			<Button
				variant="ghost"
				size="icon"
				disabled={isDisabled}
				class="h-8 w-8 text-muted-foreground hover:text-foreground"
				title={strings.volume.chapterCommentsTitle}
				aria-label={strings.volume.chapterCommentsAria(title)}
			>
				<MessageSquare class="h-4 w-4" aria-hidden="true" />
			</Button>
			{#if !isDisabled}
				<Button
					variant="ghost"
					size="icon"
					class="h-8 w-8 text-muted-foreground hover:text-foreground"
					aria-label={strings.player.downloadOffline}
				>
					<Download class="h-4 w-4" aria-hidden="true" />
				</Button>
			{/if}
		</div>
	</div>
</li>
