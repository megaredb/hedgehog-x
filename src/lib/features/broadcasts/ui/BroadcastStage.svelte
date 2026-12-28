<script lang="ts">
	import { Image as ImageIcon, Play, ZoomIn } from '@lucide/svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';
	import type { BroadcastIllustration } from '$lib/entities/broadcast';
	import { formatDuration, pluralRu } from '$lib/shared/lib/utils';
	import { resolve } from '$app/paths';
	import BroadcastStageScheduled from '$lib/features/broadcasts/ui/program-parts/BroadcastStageScheduled.svelte';
	import BroadcastStageThumbnails from '$lib/features/broadcasts/ui/program-parts/BroadcastStageThumbnails.svelte';

	interface Props {
		previewImage: BroadcastIllustration | null | undefined;
		mobileTab: string;
		images: BroadcastIllustration[];
		canZoom: boolean;
		timingIllustrations: boolean;
		broadcastTitle: string;
		hostName?: string | null;
		description?: string | null;
		programDurationSeconds?: number | null;
		programCount?: number;
		kind: string;
		countdownLabel: string;
		scheduledAtLabel: string;
		timeUntilStart: number;
		canManage: boolean;
		autoStart: boolean;
		isCurrentBroadcast: boolean;
		isPlaying: boolean;
		hasQueue: boolean;
		selectedImageId: string | null;
		isRevealed: (image: BroadcastIllustration) => boolean;
		onToggleTiming: (checked: boolean) => void;
		onOpenLightbox: () => void;
		onStartListening: () => void;
		onStartBroadcast: () => void;
		onSelectImage: (id: string) => void;
	}

	let {
		previewImage,
		mobileTab,
		images,
		canZoom,
		timingIllustrations,
		broadcastTitle,
		hostName = '',
		description = null,
		programDurationSeconds = null,
		programCount = 0,
		kind,
		countdownLabel,
		scheduledAtLabel,
		timeUntilStart,
		canManage,
		autoStart,
		isCurrentBroadcast,
		isPlaying,
		hasQueue,
		selectedImageId,
		isRevealed,
		onToggleTiming,
		onOpenLightbox,
		onStartListening,
		onStartBroadcast,
		onSelectImage
	}: Props = $props();

	const kindLabel = $derived(
		kind === 'live'
			? strings.broadcasts.badgeLiveUpper
			: kind === 'scheduled'
				? strings.broadcasts.badgeSoonUpper
				: kind === 'published'
					? strings.broadcasts.badgeReplayUpper
					: ''
	);
</script>

<div
	class="relative flex min-h-0 w-full shrink-0 basis-[38%] flex-col lg:block lg:flex-1 lg:basis-auto landscape:flex-1 landscape:basis-auto {mobileTab !==
	'overview'
		? 'max-lg:portrait:hidden'
		: 'max-lg:portrait:flex-1 max-lg:portrait:basis-auto'}"
>
	<div
		class="absolute top-3 left-3 z-30 hidden items-center gap-1 rounded-full border border-white/20 bg-black/45 px-2 py-1 text-[10px] text-white backdrop-blur-md lg:flex"
	>
		<ImageIcon class="h-3 w-3" />
		{strings.broadcasts.spoilersLabel}
		<Switch
			checked={timingIllustrations}
			onCheckedChange={onToggleTiming}
			aria-label={strings.broadcasts.spoilersAria}
		/>
	</div>
	<div
		class="pointer-events-none absolute inset-x-4 top-16 z-30 max-w-[min(44rem,75%)] lg:top-14 {kind ===
		'scheduled'
			? 'max-sm:portrait:hidden'
			: ''}"
	>
		<div class="flex flex-wrap items-center gap-2">
			{#if kindLabel}
				<span
					class="inline-flex items-center rounded-full border border-white/20 bg-black/45 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white uppercase backdrop-blur-md"
				>
					{kindLabel}
				</span>
			{/if}
			{#if hostName}
				<span class="text-xs font-medium text-white/70">{hostName}</span>
			{/if}
		</div>
		<p
			class="mt-2 line-clamp-2 text-2xl font-extrabold tracking-tight text-balance text-white drop-shadow-md sm:text-3xl lg:text-4xl"
			aria-hidden="true"
		>
			{broadcastTitle}
		</p>
		{#if description}
			<p class="mt-1 line-clamp-2 text-xs text-white/70 sm:text-sm">{description}</p>
		{/if}
		<div
			class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-white/60"
		>
			{#if scheduledAtLabel}<span>{scheduledAtLabel}</span>{/if}
			{#if kind === 'scheduled' && countdownLabel}<span>{countdownLabel}</span>{/if}
			{#if programCount > 0}
				<span>
					{programCount}
					{pluralRu(programCount, ...strings.broadcasts.programChapterForms)}
				</span>
			{/if}
			{#if programDurationSeconds}
				<span>{formatDuration(programDurationSeconds)}</span>
			{/if}
			<a
				class="pointer-events-auto font-semibold text-white/80 underline-offset-4 transition hover:text-white hover:underline"
				href={resolve('/broadcasts')}>← {strings.broadcasts.backToBroadcasts}</a
			>
		</div>
	</div>
	<div
		class="absolute inset-0 flex items-center justify-center p-2 {hasQueue
			? 'max-lg:landscape:pb-20'
			: ''} {timingIllustrations ? 'pb-2 lg:pb-8' : 'pb-2 lg:pb-32'}"
	>
		<div class="relative flex h-full w-full items-center justify-center">
			{#if previewImage}
				<button
					type="button"
					class="group relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl shadow-[0_20px_80px_rgba(0,0,0,0.55)] {canZoom
						? 'cursor-zoom-in'
						: 'cursor-default'}"
					onclick={() => {
						if (canZoom && isRevealed(previewImage)) onOpenLightbox();
					}}
					aria-disabled={!canZoom}
				>
					<img
						src={previewImage.imageUrl}
						alt={previewImage.caption ?? broadcastTitle}
						class="h-auto max-h-full w-auto max-w-full rounded-2xl object-contain {timingIllustrations &&
						!isRevealed(previewImage)
							? 'scale-105 blur-2xl'
							: ''}"
					/>
					{#if previewImage.caption || previewImage.itemTitle || previewImage.volumeTitle}
						<span
							class="pointer-events-none absolute inset-x-0 bottom-0 rounded-b-2xl bg-gradient-to-t from-black/80 via-black/45 to-transparent px-4 pt-10 pb-3 text-left text-white"
						>
							{#if previewImage.caption && (!timingIllustrations || isRevealed(previewImage))}
								<span class="block text-xs leading-snug">{previewImage.caption}</span>
							{/if}
							{#if previewImage.volumeTitle}
								<span class="mt-0.5 block text-[10px] leading-snug text-white/75">
									Том «{previewImage.volumeTitle}»
								</span>
							{/if}
							{#if previewImage.itemTitle}
								<span class="block text-[10px] leading-snug text-white/75">
									{previewImage.itemTitle}
								</span>
							{/if}
							{#if !previewImage.isCover}
								<span class="block text-[10px] leading-snug text-white/65 tabular-nums">
									{formatDuration(previewImage.programTimeSeconds)} в эфире · {formatDuration(
										previewImage.showAtSeconds
									)} в главе
								</span>
							{/if}
						</span>
					{/if}
					{#if canZoom}<span
							class="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/0 opacity-0 transition group-hover:bg-black/25 group-hover:opacity-100"
							><span
								class="flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md"
								><ZoomIn class="h-3.5 w-3.5" /> {strings.broadcasts.zoomInLabel}</span
							></span
						>{/if}
				</button>
			{/if}
			{#if kind === 'scheduled'}
				<BroadcastStageScheduled
					{countdownLabel}
					{scheduledAtLabel}
					{timeUntilStart}
					{autoStart}
					{canManage}
					{broadcastTitle}
					hostName={hostName ?? ''}
					{onStartBroadcast}
				/>
			{:else if !isCurrentBroadcast || !isPlaying}
				<button
					type="button"
					class="absolute top-1/2 left-1/2 z-20 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-2xl backdrop-blur-md transition hover:scale-105 hover:bg-black/60 sm:h-20 sm:w-20"
					onclick={onStartListening}
					aria-label={strings.broadcasts.listenBroadcastAria}
				>
					<Play class="ml-1 h-6 w-6 fill-current sm:h-8 sm:w-8" />
				</button>
			{/if}
		</div>
	</div>
	<BroadcastStageThumbnails {images} {timingIllustrations} {selectedImageId} {onSelectImage} />
</div>
