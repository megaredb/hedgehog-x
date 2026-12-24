<script lang="ts">
	import { untrack } from 'svelte';
	import BroadcastDesktopTabs from '$lib/features/broadcasts/ui/BroadcastDesktopTabs.svelte';

	type DesktopTab = 'chat' | 'program' | 'info' | 'bookmarks';

	let {
		initial = 'chat',
		isHost = false,
		canManage = false,
		kind = 'live',
		isExpanded = false
	}: {
		initial?: DesktopTab;
		isHost?: boolean;
		canManage?: boolean;
		kind?: string;
		isExpanded?: boolean;
	} = $props();

	let desktopTab = $state<DesktopTab>(untrack(() => initial));
</script>

<div class="bc-tabs-card bc-tabs-card--desktop">
	<BroadcastDesktopTabs
		{desktopTab}
		{isHost}
		{canManage}
		{kind}
		{isExpanded}
		onSelect={(tab) => (desktopTab = tab)}
		onEndBroadcast={() => {}}
		onToggleExpanded={() => {}}
		onCollapseChat={() => {}}
	/>
</div>

<style>
	.bc-tabs-card {
		width: 460px;
		border: 1px solid var(--border);
		border-radius: 14px;
		background: var(--card);
		overflow: hidden;
	}
	.bc-tabs-card--desktop {
		padding: 2px 0;
	}
</style>
