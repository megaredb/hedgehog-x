<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import type { BroadcastIllustration } from '$lib/entities/broadcast';

	interface Props {
		image: BroadcastIllustration;
		hostName: string | null;
	}

	let { image, hostName }: Props = $props();
</script>

<div
	class="absolute bottom-3 left-3 z-50 w-44 overflow-hidden rounded-xl border border-white/25 bg-black/70 shadow-2xl backdrop-blur-md"
>
	<img
		src={image.imageUrl}
		alt={image.caption ?? strings.broadcasts.illustrationFallback}
		class="h-28 w-full object-cover"
	/>
	<div class="p-2 text-[10px] leading-tight text-white/85">
		{strings.broadcasts.forcedImageCaption(
			image.caption ?? strings.broadcasts.illustrationFallback,
			hostName ?? strings.broadcasts.hostFallback
		)}
	</div>
</div>
