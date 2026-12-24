<script lang="ts">
	import BroadcastInfoPanel from '$lib/features/broadcasts/ui/BroadcastInfoPanel.svelte';
	import { mutedUsers, offlineFor, participants } from './data';

	type InfoVariant = 'listener' | 'host' | 'scheduled' | 'replay';

	let { variant = 'listener' }: { variant?: InfoVariant } = $props();

	let chatEnabled = $state(true);
	let slowModeSeconds = $state(10);
	let autoStart = $state(true);
	let chatByRecording = $state(false);
	let skipReplayPauses = $state(false);
</script>

<BroadcastInfoPanel
	kind={variant === 'replay' ? 'published' : variant === 'scheduled' ? 'scheduled' : 'live'}
	listeners={variant === 'scheduled' ? 48 : variant === 'replay' ? 0 : 128}
	viewersCount={variant === 'replay' ? 3420 : 0}
	{participants}
	canManage={variant === 'host' || variant === 'scheduled'}
	canModerateChat={variant === 'host' || variant === 'scheduled'}
	currentUserId={variant === 'host' || variant === 'scheduled' ? 'host-user' : 'listener-1'}
	hostUserId={variant === 'replay' ? null : 'host-user'}
	{chatEnabled}
	{slowModeSeconds}
	mutedUsers={variant === 'host' ? mutedUsers : []}
	bind:chatByRecording
	{skipReplayPauses}
	onSetSkipReplayPauses={(enabled) => (skipReplayPauses = enabled)}
	{autoStart}
	scheduledAtLabel="26 декабря, 18:00"
	className="bc-force-flex"
	onSetChat={(enabled) => (chatEnabled = enabled)}
	onSetSlowMode={(seconds) => (slowModeSeconds = seconds)}
	onMuteUser={() => {}}
	onUnmuteUser={() => {}}
	onEndBroadcast={() => {}}
	onSetAutoStart={(enabled) => (autoStart = enabled)}
	replayOffline={variant === 'replay' ? offlineFor('downloaded') : null}
/>
