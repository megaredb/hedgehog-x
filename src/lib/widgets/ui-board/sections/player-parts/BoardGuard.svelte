<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	// Board-only isolation: real player parts stay hoverable (tooltips, volume popover,
	// most-replayed wave), but pointer/keyboard/wheel activation never reaches their
	// handlers, so the shared audioStore is not mutated by the showcase.
	function halt(event: Event) {
		event.stopPropagation();
	}

	function block(event: Event) {
		event.preventDefault();
		event.stopPropagation();
	}
</script>

<div
	class="player-guard"
	onpointerdowncapture={block}
	onmousedowncapture={halt}
	onclickcapture={block}
	onkeydowncapture={block}
	onkeyupcapture={halt}
	onwheelcapture={block}
	oninputcapture={block}
	onchangecapture={halt}
	oncontextmenucapture={halt}
>
	{@render children?.()}
</div>

<style>
	.player-guard {
		display: contents;
	}
</style>
