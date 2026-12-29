<script lang="ts">
	import { Image as ImageIcon } from '@lucide/svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';
	import type { BroadcastIllustration } from '$lib/entities/broadcast';
	import BroadcastIllustrationMeta from './list-parts/BroadcastIllustrationMeta.svelte';

	interface Props {
		/** `mobile` is the portrait in-page panel; `landscape` is the rotated-phone side panel. */
		layout: 'mobile' | 'landscape';
		images: BroadcastIllustration[];
		timingIllustrations: boolean;
		isRevealed: (image: BroadcastIllustration) => boolean;
		onToggleTiming: (checked: boolean) => void;
		onSelect: (id: string) => void;
	}

	let { layout, images, timingIllustrations, isRevealed, onToggleTiming, onSelect }: Props =
		$props();

	const layoutClass = $derived(
		layout === 'mobile'
			? 'flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain rounded-2xl border border-border/50 bg-card/90 p-3 shadow-xl backdrop-blur-xl lg:hidden landscape:hidden'
			: 'hidden min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-3 max-lg:landscape:flex'
	);
</script>

<div class={layoutClass}>
	<label
		class="mb-3 flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/30 px-3 py-2 text-xs"
	>
		<span class="flex items-center gap-1"
			><ImageIcon class="h-3 w-3" /> {strings.broadcasts.spoilersLabel}</span
		>
		<Switch
			checked={timingIllustrations}
			onCheckedChange={onToggleTiming}
			aria-label={strings.broadcasts.spoilersAria}
		/>
	</label>
	<div class="grid grid-cols-2 gap-2">
		{#each images as image (image.key || image.id)}
			{@const revealed = isRevealed(image)}
			{@const blurred = timingIllustrations && !revealed}
			<button
				type="button"
				class="overflow-hidden {layout === 'mobile'
					? 'rounded-xl'
					: 'rounded-lg'} border border-border/50 bg-muted/30 text-left transition hover:border-primary/50 disabled:cursor-default"
				disabled={!revealed}
				onclick={() => {
					if (!revealed) return;
					onSelect(image.key || image.id);
				}}
			>
				<img
					src={image.imageUrl}
					alt={image.caption ?? ''}
					class="aspect-[4/3] w-full object-cover transition {blurred ? 'scale-105 blur-xl' : ''}"
					loading="lazy"
				/>
				<BroadcastIllustrationMeta {image} variant={layout} {blurred} class="block px-2 py-1" />
			</button>
		{/each}
	</div>
</div>
