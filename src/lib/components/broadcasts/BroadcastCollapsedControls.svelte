<script lang="ts">
	import { Maximize2, MessageCircle, Minimize2 } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	interface Props {
		isExpanded: boolean;
		onToggleExpanded: () => void;
		onShowChat: () => void;
	}

	let { isExpanded, onToggleExpanded, onShowChat }: Props = $props();
</script>

<div
	class="absolute top-[calc(0.75rem+var(--broadcast-top-offset))] right-3 z-50 hidden flex-col items-end gap-2 lg:flex landscape:flex"
>
	<button
		type="button"
		class="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65"
		onclick={onToggleExpanded}
		aria-label={isExpanded
			? strings.broadcasts.exitFullscreenAria
			: strings.broadcasts.enterFullscreenAria}
		>{#if isExpanded}<Minimize2 class="h-4 w-4" />{:else}<Maximize2 class="h-4 w-4" />{/if}</button
	>
	<button
		type="button"
		class="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65"
		onclick={onShowChat}
		aria-label={strings.broadcasts.openChatAria}><MessageCircle class="h-4 w-4" /></button
	>
</div>
