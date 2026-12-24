<script lang="ts">
	import { untrack } from 'svelte';
	import BroadcastMobileTabs from '$lib/features/broadcasts/ui/BroadcastMobileTabs.svelte';

	type MobileTab =
		'overview' | 'illustrations' | 'chat' | 'program' | 'info' | 'bookmarks' | 'donate';

	let {
		initial = 'overview',
		isHost = false,
		isExpanded = false
	}: { initial?: MobileTab; isHost?: boolean; isExpanded?: boolean } = $props();

	let mobileTab = $state<MobileTab>(untrack(() => initial));
</script>

<div class="bc-tabs-card bc-tabs-card--mobile">
	<BroadcastMobileTabs
		{mobileTab}
		{isHost}
		{isExpanded}
		onSelect={(tab) => (mobileTab = tab)}
		onToggleExpanded={() => {}}
	/>
</div>

<style>
	.bc-tabs-card--mobile {
		--broadcast-top-offset: 0px;
		position: relative;
		width: 440px;
		height: 70px;
		border-radius: 14px;
		background: linear-gradient(135deg, #2a1515, #140c0c);
		overflow: hidden;
	}
	/* portrait:flex is breakpoint-hidden on the desktop board; force the real bar visible. */
	.bc-tabs-card--mobile > :global(div) {
		display: flex !important;
	}
</style>
