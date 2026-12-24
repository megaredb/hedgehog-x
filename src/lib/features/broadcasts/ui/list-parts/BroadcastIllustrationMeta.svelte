<script lang="ts">
	import type { BroadcastIllustration } from '$lib/entities/broadcast';
	import { formatDuration } from '$lib/shared/lib/utils';

	type Variant = 'mobile' | 'landscape' | 'picker';

	interface Props {
		image: BroadcastIllustration;
		variant: Variant;
		blurred: boolean;
		class?: string;
	}

	let { image, variant, blurred, class: className = '' }: Props = $props();

	const captionClass = $derived(
		variant === 'picker'
			? `text-[9px] leading-tight font-medium ${blurred ? 'blur-[4px]' : ''}`
			: `${variant === 'mobile' ? 'text-[9px]' : 'text-[10px]'} text-muted-foreground ${blurred ? 'blur-[5px]' : ''}`
	);
	const metaClass = $derived(
		variant === 'picker'
			? 'text-[8px] leading-tight text-muted-foreground'
			: 'text-[9px] leading-snug text-muted-foreground'
	);
</script>

<span class={className}>
	{#if image.caption}
		<span class="block truncate {captionClass}">{image.caption}</span>
	{/if}
	{#if image.volumeTitle}
		<span class="block {metaClass}">Том «{image.volumeTitle}»</span>
	{/if}
	{#if image.itemTitle}
		<span class="block truncate {metaClass}">{image.itemTitle}</span>
	{/if}
	{#if !image.isCover}
		<span class="block truncate {metaClass} tabular-nums">
			{formatDuration(image.programTimeSeconds)} в эфире · {formatDuration(image.showAtSeconds)} в главе
		</span>
	{/if}
</span>
