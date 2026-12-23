<script lang="ts">
	import { Image as ImageIcon } from '@lucide/svelte';
	import { Switch } from '$lib/components/ui/switch';
	import { strings } from '$lib/constants/strings';
	import type { BroadcastIllustration } from '$lib/broadcasts/illustrations';
	import { formatDuration } from '$lib/utils/time';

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
			<button
				type="button"
				class="overflow-hidden {layout === 'mobile'
					? 'rounded-xl'
					: 'rounded-lg'} border border-border/50 bg-muted/30 text-left transition hover:border-primary/50 disabled:cursor-default"
				disabled={!isRevealed(image)}
				onclick={() => {
					if (!isRevealed(image)) return;
					onSelect(image.key || image.id);
				}}
			>
				<img
					src={image.imageUrl}
					alt={image.caption ?? ''}
					class="aspect-[4/3] w-full object-cover transition {timingIllustrations &&
					!isRevealed(image)
						? 'scale-105 blur-xl'
						: ''}"
					loading="lazy"
				/>
				<span class="block px-2 py-1">
					{#if image.caption}
						<span
							class="block truncate {layout === 'mobile'
								? 'text-[9px]'
								: 'text-[10px]'} text-muted-foreground {timingIllustrations && !isRevealed(image)
								? 'blur-[5px]'
								: ''}">{image.caption}</span
						>
					{/if}
					{#if image.volumeTitle}
						<span class="block text-[9px] leading-snug text-muted-foreground">
							Том «{image.volumeTitle}»
						</span>
					{/if}
					{#if image.itemTitle}
						<span class="block truncate text-[9px] text-muted-foreground">{image.itemTitle}</span>
					{/if}
					{#if !image.isCover}
						<span class="block truncate text-[9px] text-muted-foreground tabular-nums">
							{formatDuration(image.programTimeSeconds)} в эфире · {formatDuration(
								image.showAtSeconds
							)} в главе
						</span>
					{/if}
				</span>
			</button>
		{/each}
	</div>
</div>
