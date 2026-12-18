<script lang="ts">
	import { Image as ImageIcon } from '@lucide/svelte';
	import { Switch } from '$lib/components/ui/switch';
	import { strings } from '$lib/constants/strings';

	interface Image {
		id: string;
		imageUrl: string;
		caption: string | null;
		showAtSeconds: number;
	}

	interface Props {
		images: Image[];
		timingIllustrations: boolean;
		pageTimelineTime: number;
		isRevealed: (image: Image) => boolean;
		onToggleTiming: (checked: boolean) => void;
		onSelect: (id: string) => void;
	}

	let {
		images,
		timingIllustrations,
		pageTimelineTime,
		isRevealed,
		onToggleTiming,
		onSelect
	}: Props = $props();
</script>

<div
	class="hidden min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-3 max-lg:landscape:flex"
>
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
		{#each images as image (image.id)}
			<button
				type="button"
				class="overflow-hidden rounded-lg border border-border/50 bg-muted/30 text-left transition hover:border-primary/50 disabled:cursor-default"
				disabled={!isRevealed(image)}
				onclick={() => {
					if (!isRevealed(image)) return;
					onSelect(image.id);
				}}
				><img
					src={image.imageUrl}
					alt={image.caption ?? ''}
					class="aspect-[4/3] w-full object-cover transition {timingIllustrations &&
					image.showAtSeconds > pageTimelineTime
						? 'scale-105 blur-xl'
						: ''}"
					loading="lazy"
				/></button
			>
		{/each}
	</div>
</div>
