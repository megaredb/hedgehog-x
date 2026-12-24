<script lang="ts">
	import { Check } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import type { BroadcastIllustration } from '$lib/entities/broadcast';
	import PickerConfirmHeader from './list-parts/PickerConfirmHeader.svelte';
	import BroadcastIllustrationMeta from './list-parts/BroadcastIllustrationMeta.svelte';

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
	<PickerConfirmHeader
		cancelAriaLabel={strings.broadcasts.cancelIllustrationPickAria}
		confirmLabel={strings.broadcasts.doneWithCount(selectedIds.length)}
		confirmDisabled={selectedIds.length === 0}
		{onCancel}
		{onConfirm}
	/>
	<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
		{#each images as image (image.key || image.id)}
			{@const selected = selectedIds.includes(image.id)}
			{@const blurred = timingIllustrations && !isRevealed(image)}
			<button
				type="button"
				class="relative overflow-hidden rounded-lg border-2 text-left transition {selected
					? 'border-primary'
					: 'border-transparent hover:border-border'}"
				onclick={() => onToggle(image.id)}
				aria-pressed={selected}
			>
				<img
					src={image.imageUrl}
					alt={image.caption ?? ''}
					class="aspect-square w-full object-cover {blurred ? 'blur-xl' : ''}"
					loading="lazy"
				/>
				<BroadcastIllustrationMeta
					{image}
					variant="picker"
					{blurred}
					class="block min-w-0 px-1.5 py-1"
				/>
				{#if selected}
					<span
						class="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
						><Check class="h-2.5 w-2.5" /></span
					>
				{/if}
			</button>
		{/each}
	</div>
</div>
