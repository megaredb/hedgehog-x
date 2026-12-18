<script lang="ts">
	import { Check, X } from '@lucide/svelte';
	import { formatDuration } from '$lib/utils/time';
	import { strings } from '$lib/constants/strings';

	interface Image {
		id: string;
		imageUrl: string;
		caption: string | null;
		showAtSeconds: number;
	}

	interface Props {
		images: Image[];
		selectedIds: string[];
		timingIllustrations: boolean;
		pageTimelineTime: number;
		className?: string;
		onCancel: () => void;
		onConfirm: () => void;
		onToggle: (id: string) => void;
	}

	let {
		images,
		selectedIds,
		timingIllustrations,
		pageTimelineTime,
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
	<div class="grid grid-cols-3 gap-2">
		{#each images as image (image.id)}
			<button
				type="button"
				class="relative overflow-hidden rounded-lg border-2 transition {selectedIds.includes(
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
					class="aspect-square w-full object-cover {timingIllustrations &&
					image.showAtSeconds > pageTimelineTime
						? 'blur-xl'
						: ''}"
					loading="lazy"
				/>
				<span class="absolute inset-x-0 bottom-0 bg-black/60 px-1 py-0.5 text-[8px] text-white"
					>{formatDuration(image.showAtSeconds)}</span
				>
				{#if selectedIds.includes(image.id)}<span
						class="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
						><Check class="h-2.5 w-2.5" /></span
					>{/if}
			</button>
		{/each}
	</div>
</div>
