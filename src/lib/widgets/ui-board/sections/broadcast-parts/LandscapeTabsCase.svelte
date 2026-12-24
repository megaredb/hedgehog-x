<script lang="ts">
	import { untrack } from 'svelte';
	import BroadcastLandscapeTabs from '$lib/features/broadcasts/ui/BroadcastLandscapeTabs.svelte';

	type LandscapeTab = 'chat' | 'program' | 'illustrations' | 'info' | 'donate' | 'bookmarks';

	let {
		initial = 'chat',
		isHost = false,
		isExpanded = false
	}: { initial?: LandscapeTab; isHost?: boolean; isExpanded?: boolean } = $props();

	let landscapeTab = $state<LandscapeTab>(untrack(() => initial));
</script>

<div class="bc-tabs-card bc-tabs-card--landscape">
	<BroadcastLandscapeTabs
		{landscapeTab}
		{isHost}
		{isExpanded}
		onSelect={(tab) => (landscapeTab = tab)}
		onToggleExpanded={() => {}}
		onCollapseChat={() => {}}
	/>
</div>

<style>
	.bc-tabs-card--landscape {
		width: 460px;
		border-radius: 14px;
		background: var(--card);
		overflow: hidden;
	}
	/* max-lg:landscape:flex is breakpoint-hidden on the desktop board; force the real bar visible. */
	.bc-tabs-card--landscape > :global(div) {
		display: flex !important;
	}
</style>
