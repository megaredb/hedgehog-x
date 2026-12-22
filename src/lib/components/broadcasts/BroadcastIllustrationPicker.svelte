<script lang="ts">
	import { Check, X } from '@lucide/svelte';
	import { formatDuration } from '$lib/utils/time';
	import { strings } from '$lib/constants/strings';
	import type { BroadcastIllustration } from '$lib/broadcasts/illustrations';

	interface Props {
		images: BroadcastIllustration[];
		selectedIds: string[];
		timingIllustrations: boolean;
		isRevealed: (image: BroadcastIllustration) => boolean;
		className?: string;
		onCancel: () => void;
		onConfirm: () => void;
		onToggle: (id: string) => void;
	}

	let {
		images,
		selectedIds,
		timingIllustrations,
		isRevealed,
		className = '',
		onCancel,
		onConfirm,
		onToggle
	}: Props = $props();
</script>

<div class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-3 {className}">
	<div class="mb-2 flex items-center justify-between gap-2">
		<button
			type="button"
			class="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
			onclick={onCancel}
			aria-label={strings.broadcasts.cancelIllustrationPickAria}><X class="h-4 w-4" /></button
		>
		<button
			type="button"
			class="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-[10px] font-semibold text-primary-foreground disabled:opacity-40"
			disabled={selectedIds.length === 0}
			onclick={onConfirm}
			><Check class="h-3 w-3" /> {strings.broadcasts.doneWithCount(selectedIds.length)}</button
		>
	</div>
	<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
		{#each images as image (image.key || image.id)}
			<button
				type="button"
				class="relative overflow-hidden rounded-lg border-2 text-left transition {selectedIds.includes(
					image.id
				)
					? 'border-primary'
					: 'border-transparent hover:border-border'}"
				onclick={() => onToggle(image.id)}
				aria-pressed={selectedIds.includes(image.id)}
			>
				<img
					src={image.imageUrl}
					alt={image.caption ?? ''}
					class="aspect-square w-full object-cover {timingIllustrations && !isRevealed(image)
						? 'blur-xl'
						: ''}"
					loading="lazy"
				/>
				<span class="block min-w-0 px-1.5 py-1">
					{#if image.caption}
						<span
							class="block truncate text-[9px] leading-tight font-medium {timingIllustrations &&
							!isRevealed(image)
								? 'blur-[4px]'
								: ''}">{image.caption}</span
						>
					{/if}
					{#if image.volumeTitle}
						<span class="block text-[8px] leading-tight text-muted-foreground">
							Том «{image.volumeTitle}»
						</span>
					{/if}
					{#if image.itemTitle}
						<span class="block truncate text-[8px] leading-tight text-muted-foreground">
							{image.itemTitle}
						</span>
					{/if}
					{#if !image.isCover}
						<span
							class="block truncate text-[8px] leading-tight text-muted-foreground tabular-nums"
						>
							{formatDuration(image.programTimeSeconds)} в эфире · {formatDuration(
								image.showAtSeconds
							)} в главе
						</span>
					{/if}
				</span>
				{#if selectedIds.includes(image.id)}<span
						class="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
						><Check class="h-2.5 w-2.5" /></span
					>{/if}
			</button>
		{/each}
	</div>
</div>
