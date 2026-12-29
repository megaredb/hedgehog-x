<script lang="ts">
	import { X, ZoomIn, ZoomOut, RotateCcw } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		zoom: number;
		onzoomin: () => void;
		onzoomout: () => void;
		onreset: () => void;
		onclose: () => void;
	}

	let { zoom, onzoomin, onzoomout, onreset, onclose }: Props = $props();

	const iconButtonClass =
		'h-9 w-9 rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70';
</script>

<!-- Floating top control bar -->
<div class="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-center justify-between p-4">
	<div class="pointer-events-auto flex items-center gap-2">
		<Button
			variant="ghost"
			size="icon"
			class={iconButtonClass}
			onclick={onzoomin}
			title={strings.ui.zoomInTitle}
			aria-label={strings.broadcasts.zoomInLabel}
		>
			<ZoomIn class="h-4.5 w-4.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon"
			class={iconButtonClass}
			onclick={onzoomout}
			title={strings.ui.zoomOutTitle}
			aria-label={strings.ui.zoomOutAria}
		>
			<ZoomOut class="h-4.5 w-4.5" />
		</Button>
		{#if zoom > 1}
			<Button
				variant="ghost"
				size="sm"
				class="h-9 gap-1.5 rounded-full bg-black/50 px-3 text-xs text-white backdrop-blur-sm hover:bg-black/70"
				onclick={onreset}
				title={strings.ui.resetZoomTitle}
			>
				<RotateCcw class="h-3.5 w-3.5" />
				<span>{Math.round(zoom * 100)}%</span>
			</Button>
		{/if}
	</div>

	<Button
		variant="ghost"
		size="icon"
		class="pointer-events-auto h-9 w-9 rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70"
		onclick={onclose}
		title={strings.ui.closeEscTitle}
		aria-label={strings.common.close}
	>
		<X class="h-5 w-5" />
	</Button>
</div>
