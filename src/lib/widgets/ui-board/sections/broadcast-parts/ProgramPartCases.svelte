<script lang="ts">
	import { getBroadcastProgramListenProgress } from '$lib/entities/broadcast';
	import BroadcastProgramVolume from '$lib/features/broadcasts/ui/program-parts/BroadcastProgramVolume.svelte';
	import BroadcastProgramChapterRow from '$lib/features/broadcasts/ui/program-parts/BroadcastProgramChapterRow.svelte';
	import BroadcastProgramSummary from '$lib/features/broadcasts/ui/program-parts/BroadcastProgramSummary.svelte';
	import BroadcastInfoAutoStart from '$lib/features/broadcasts/ui/program-parts/BroadcastInfoAutoStart.svelte';
	import BroadcastInfoModeration from '$lib/features/broadcasts/ui/program-parts/BroadcastInfoModeration.svelte';
	import BroadcastInfoMutedUsers from '$lib/features/broadcasts/ui/program-parts/BroadcastInfoMutedUsers.svelte';
	import BroadcastInfoParticipants from '$lib/features/broadcasts/ui/program-parts/BroadcastInfoParticipants.svelte';
	import BroadcastBookmarkRow from '$lib/features/broadcasts/ui/program-parts/BroadcastBookmarkRow.svelte';
	import BroadcastStageScheduled from '$lib/features/broadcasts/ui/program-parts/BroadcastStageScheduled.svelte';
	import BroadcastStageThumbnails from '$lib/features/broadcasts/ui/program-parts/BroadcastStageThumbnails.svelte';
	import { createProgramReorder } from '$lib/features/broadcasts/ui/program-parts/program-reorder.svelte';
	import { groupProgramByVolume } from '$lib/features/broadcasts/ui/program-parts/program-panel-groups';
	import {
		livePlaylist,
		liveSegments,
		replayPlaylist,
		replaySegments,
		participants,
		mutedUsers
	} from './data';
	import { ILLUSTRATIONS, BOOKMARKS, sharedClipFor } from '../broadcast-chat-parts/fixtures';

	interface Props {
		part:
			| 'volume'
			| 'row'
			| 'summary'
			| 'autostart'
			| 'moderation'
			| 'muted'
			| 'participants'
			| 'bookmark'
			| 'stage-scheduled'
			| 'stage-thumbnails';
	}

	let { part }: Props = $props();

	const noop = () => {};
	const liveGroups = groupProgramByVolume(livePlaylist);
	const liveProgress = getBroadcastProgramListenProgress(livePlaylist, liveSegments, {
		currentItemId: 'demo-item-1',
		currentAudioSeconds: 900
	});
	const replayProgress = getBroadcastProgramListenProgress(replayPlaylist, replaySegments);
	const reorder = createProgramReorder(() => ({
		volumeGroups: liveGroups,
		activeItemId: 'demo-item-1',
		progress: liveProgress,
		canReorder: true,
		onReorder: noop,
		onError: noop,
		onAnnounce: noop
	}));
</script>

{#if part === 'volume'}
	<div class="w-[430px]">
		<BroadcastProgramVolume
			group={liveGroups[0]}
			groupIndex={0}
			activeItemId="demo-item-1"
			currentBadge="В эфире"
			progress={liveProgress}
			canSwitch
			canEdit
			canReorder
			{reorder}
			switchingItemId={null}
			removingItemId={null}
			adding={false}
			onSwitch={noop}
			onRemove={noop}
		/>
	</div>
{:else if part === 'row'}
	<ol class="w-[430px] space-y-1">
		<BroadcastProgramChapterRow
			row={liveGroups[0].rows[0]}
			activeItemId="demo-item-1"
			currentBadge="В эфире"
			progress={liveProgress}
			canSwitch
			canEdit
			canReorder
			{reorder}
			switchingItemId={null}
			removingItemId={null}
			adding={false}
			onSwitch={noop}
			onRemove={noop}
		/>
		<BroadcastProgramChapterRow
			row={liveGroups[0].rows[1]}
			activeItemId="demo-item-1"
			currentBadge="В эфире"
			progress={liveProgress}
			canSwitch
			canEdit
			canReorder
			{reorder}
			switchingItemId={null}
			removingItemId={null}
			adding={false}
			onSwitch={noop}
			onRemove={noop}
		/>
	</ol>
{:else if part === 'summary'}
	<div class="w-[430px]">
		<BroadcastProgramSummary
			kind="published"
			listeners={0}
			programItems={replayPlaylist}
			programProgress={replayProgress}
			programDurationSeconds={5520}
			programElapsedSeconds={0}
		/>
	</div>
{:else if part === 'autostart'}
	<div class="w-[400px]">
		<BroadcastInfoAutoStart
			autoStart={true}
			scheduledAtLabel="24 декабря, 18:00"
			canManage={true}
			onSetAutoStart={noop}
		/>
		<BroadcastInfoAutoStart autoStart={false} scheduledAtLabel="" canManage={false} />
	</div>
{:else if part === 'moderation'}
	<div class="w-[400px]">
		<BroadcastInfoModeration
			chatEnabled={true}
			slowModeSeconds={10}
			onSetChat={noop}
			onSetSlowMode={noop}
		/>
	</div>
{:else if part === 'muted'}
	<div class="w-[400px]"><BroadcastInfoMutedUsers {mutedUsers} onUnmuteUser={noop} /></div>
{:else if part === 'participants'}
	<div class="w-[400px]">
		<BroadcastInfoParticipants
			kind="live"
			audienceCount={128}
			{participants}
			canModerateChat
			currentUserId="listener-1"
			hostUserId="host-user"
			{mutedUsers}
			onMuteUser={noop}
			onUnmuteUser={noop}
		/>
	</div>
{:else if part === 'bookmark'}
	<div class="w-[420px] space-y-1">
		<BroadcastBookmarkRow
			bookmark={BOOKMARKS[0]}
			clip={sharedClipFor(BOOKMARKS[0])}
			onSeek={noop}
			onShare={noop}
			onTogglePublic={noop}
			onEdit={noop}
			onRemove={noop}
		/>
		<BroadcastBookmarkRow
			bookmark={BOOKMARKS[2]}
			clip={null}
			onSeek={noop}
			onShare={noop}
			onTogglePublic={noop}
			onEdit={noop}
			onRemove={noop}
		/>
	</div>
{:else if part === 'stage-scheduled'}
	<div class="relative h-80 w-[640px] overflow-hidden rounded-2xl bg-black">
		<BroadcastStageScheduled
			countdownLabel="00:15:00"
			scheduledAtLabel="24 декабря, 18:00"
			timeUntilStart={900}
			autoStart={true}
			canManage={true}
			onStartBroadcast={noop}
		/>
	</div>
{:else if part === 'stage-thumbnails'}
	<div class="relative h-32 w-[640px] overflow-hidden rounded-2xl bg-black">
		<BroadcastStageThumbnails
			images={ILLUSTRATIONS}
			timingIllustrations={false}
			selectedImageId={ILLUSTRATIONS[0].key}
			onSelectImage={noop}
		/>
	</div>
{/if}
