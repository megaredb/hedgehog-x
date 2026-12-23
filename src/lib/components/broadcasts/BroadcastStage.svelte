<script lang="ts">
	import { Image as ImageIcon, Play, ZoomIn } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';
	import { strings } from '$lib/constants/strings';
	import type { BroadcastIllustration } from '$lib/broadcasts/illustrations';
	import { formatDuration } from '$lib/utils/time';

	interface Props {
		previewImage: BroadcastIllustration | null | undefined;
		mobileTab: string;
		images: BroadcastIllustration[];
		canZoom: boolean;
		timingIllustrations: boolean;
		broadcastTitle: string;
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
					aria-label={strings.broadcasts.openImageAria}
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
				<div
					class="absolute top-1/2 left-1/2 z-20 w-[min(88vw,32rem)] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-white/20 bg-black/55 px-5 py-6 text-center text-white shadow-2xl backdrop-blur-md sm:px-8 sm:py-8"
				>
					<p class="text-[10px] font-bold tracking-[0.18em] text-white/75 uppercase">
						{strings.broadcasts.beforeBroadcastStart}
					</p>
					<p class="mt-2 font-mono text-4xl font-black tracking-tight tabular-nums sm:text-6xl">
						{countdownLabel}
					</p>
					<p class="mt-3 text-xs text-white/75 sm:text-sm">{scheduledAtLabel}</p>
					{#if timeUntilStart <= 0}
						{#if autoStart}
							<p class="mt-2 text-[10px] text-white/60">
								{strings.broadcasts.startingBroadcastEllipsis}
							</p>
						{:else}
							<p class="mx-auto mt-2 max-w-xs text-xs leading-snug text-white/80" role="status">
								{strings.broadcasts.autoStartWaitingStage}
							</p>
						{/if}
					{/if}
					{#if canManage}
						<Button size="sm" class="mt-4 gap-1.5" onclick={onStartBroadcast}>
							<Play class="h-4 w-4" />
							{timeUntilStart <= 0 && !autoStart
								? strings.broadcasts.autoStartManualStartBtn
								: strings.broadcasts.startBroadcastBtn}
						</Button>
					{/if}
				</div>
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
	{#if !timingIllustrations && images.length > 0}
		<div class="absolute inset-x-4 bottom-2 z-20 max-lg:hidden">
			<div class="no-scrollbar flex gap-2 overflow-x-auto pb-1">
				{#each images as image (image.key || image.id)}
					<button
						type="button"
						class="shrink-0 overflow-hidden rounded-lg border-2 transition {selectedImageId ===
						(image.key || image.id)
							? 'border-primary'
							: 'border-white/20 hover:border-white/50'}"
						onclick={() => onSelectImage(image.key || image.id)}
						aria-label={image.caption ?? strings.broadcasts.illustrationFallback}
					>
						<img
							src={image.imageUrl}
							alt={image.caption ?? ''}
							class="h-16 w-24 object-cover sm:h-20 sm:w-32"
							loading="lazy"
						/>
					</button>
				{/each}
			</div>
		</div>
	{/if}
</div>
