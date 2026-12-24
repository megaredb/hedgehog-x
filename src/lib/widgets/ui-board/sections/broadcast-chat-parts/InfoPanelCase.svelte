<script lang="ts">
	import BroadcastInfoPanel from '$lib/features/broadcasts/ui/BroadcastInfoPanel.svelte';
	import { HOST_ID, MUTED_USERS, PARTICIPANTS, SLOW_MODE_SECONDS } from './fixtures';

	type InfoPanelState = 'live-owner' | 'scheduled-owner' | 'published-viewer';

	let { state }: { state: InfoPanelState } = $props();

	const isLive = $derived(state === 'live-owner');
	const isScheduled = $derived(state === 'scheduled-owner');
	const canManage = $derived(state !== 'published-viewer');
</script>

<div
	class="flex h-[560px] w-[440px] flex-col rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
	data-info-panel-state={state}
>
	<BroadcastInfoPanel
		kind={isLive ? 'live' : isScheduled ? 'scheduled' : 'published'}
		listeners={isLive ? 128 : isScheduled ? 0 : 0}
		viewersCount={isLive ? 342 : isScheduled ? 0 : 1284}
		participants={state === 'published-viewer' ? PARTICIPANTS.slice(0, 3) : PARTICIPANTS}
		{canManage}
		canModerateChat={canManage}
		currentUserId={state === 'published-viewer' ? 'u-anya' : HOST_ID}
		hostUserId={state === 'published-viewer' ? null : HOST_ID}
		chatEnabled={true}
		slowModeSeconds={isLive ? SLOW_MODE_SECONDS : 0}
		mutedUsers={isLive ? MUTED_USERS : []}
		chatByRecording={false}
		skipReplayPauses={false}
		autoStart={true}
		scheduledAtLabel={isScheduled ? '24 декабря, 21:00' : ''}
		replayOffline={null}
		onSetChat={() => {}}
		onSetSlowMode={() => {}}
		onMuteUser={() => {}}
		onUnmuteUser={() => {}}
		onEndBroadcast={() => {}}
		onSetAutoStart={() => {}}
		onSetSkipReplayPauses={() => {}}
		className="flex!"
	/>
</div>
