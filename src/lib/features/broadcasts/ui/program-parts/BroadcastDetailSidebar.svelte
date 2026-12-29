<script lang="ts">
	import { broadcastChatCapabilities } from '$lib/entities/broadcast';
	import BroadcastDesktopTabs from '$lib/features/broadcasts/ui/BroadcastDesktopTabs.svelte';
	import BroadcastLandscapeTabs from '$lib/features/broadcasts/ui/BroadcastLandscapeTabs.svelte';
	import BroadcastIllustrationGrid from '$lib/features/broadcasts/ui/BroadcastIllustrationGrid.svelte';
	import BroadcastProgramTab from '$lib/features/broadcasts/ui/BroadcastProgramTab.svelte';
	import BroadcastInfoPanel from '$lib/features/broadcasts/ui/BroadcastInfoPanel.svelte';
	import BroadcastBookmarksPanel from '$lib/features/broadcasts/ui/BroadcastBookmarksPanel.svelte';
	import BroadcastDetailChatArea from '$lib/features/broadcasts/ui/program-parts/BroadcastDetailChatArea.svelte';
	import type { BroadcastPageData } from '$lib/server/broadcasts-page';
	import type { useBroadcastPage } from '$lib/features/broadcasts/model/page-controller.svelte';

	type BroadcastDetailVm = ReturnType<typeof useBroadcastPage>;

	interface Props {
		vm: BroadcastDetailVm;
		data: BroadcastPageData;
		requestEndBroadcast: () => void;
		onEditProgram?: () => void;
		drawerMode?: boolean;
		mobileTabOverride?:
			'overview' | 'illustrations' | 'chat' | 'program' | 'info' | 'bookmarks' | null;
	}

	let {
		vm,
		data,
		requestEndBroadcast,
		onEditProgram,
		drawerMode = false,
		mobileTabOverride = null
	}: Props = $props();

	const broadcast = $derived(vm.broadcast);
	const kind = $derived(vm.kind);
	const listeners = $derived(vm.listeners);
	const participants = $derived(vm.participants);
	const desktopTab = $derived(vm.desktopTab);
	const mobileTab = $derived(mobileTabOverride ?? vm.mobileTab);
	const landscapeTab = $derived(vm.landscapeTab);
	const isExpanded = $derived(vm.isExpanded);
	const isHost = $derived(vm.isHost);
	const canManage = $derived(vm.canManage);
	const isChatCollapsed = $derived(vm.isChatCollapsed);
	const scheduledAtLabel = $derived(vm.scheduledAtLabel);
	const currentProgramItemId = $derived(vm.currentProgramItemId);
	const displayedBookmarks = $derived(vm.displayedBookmarks);
	const mutedUsers = $derived(vm.mutedUsers);
	const currentUserId = $derived(vm.currentUserId);
	const bookmarkStatus = $derived(vm.bookmarkStatus);

	const programDurationSeconds = $derived(
		kind === 'published' ? vm.replayProgramDurationSeconds : broadcast.programDurationSeconds
	);
	const programElapsedSeconds = $derived.by(() => {
		if (kind !== 'live' || !broadcast.startedAt) return 0;
		return Math.max(
			0,
			Math.floor((vm.nowMs - vm.clockSkew - new Date(broadcast.startedAt).getTime()) / 1000)
		);
	});
	const programCurrentAudioSeconds = $derived(kind === 'live' ? vm.liveOffset : null);
	const programCanSwitch = $derived(canManage && Boolean(broadcast.hostUserId) && kind === 'live');
	const programCanEdit = $derived(canManage && kind === 'live');
	const chatCapabilities = $derived(
		broadcastChatCapabilities({ kind, chatOpen: vm.chatOpen, muted: Boolean(vm.myMute), canManage })
	);
	const canModerateChat = $derived(chatCapabilities.canModerate);
</script>

<aside
	class="relative flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 {isChatCollapsed
		? 'hidden'
		: ''} shadow-[0_18px_70px_rgba(0,0,0,0.45)] backdrop-blur-xl lg:w-[472px] lg:flex-none max-lg:landscape:w-[48%] max-lg:landscape:flex-none {mobileTab ===
		'overview' || mobileTab === 'illustrations'
		? 'max-lg:portrait:hidden'
		: ''}"
>
	<BroadcastDesktopTabs
		{desktopTab}
		mentionUnreadCount={vm.mentionUnreadCount}
		{isHost}
		{canManage}
		{kind}
		{isExpanded}
		onSelect={vm.setDesktopTab}
		onEndBroadcast={requestEndBroadcast}
		onToggleExpanded={vm.toggleExpanded}
		onCollapseChat={vm.collapseChat}
	/>
	<BroadcastLandscapeTabs
		{landscapeTab}
		mentionUnreadCount={vm.mentionUnreadCount}
		{isHost}
		{isExpanded}
		onSelect={vm.setLandscapeTab}
		onToggleExpanded={vm.toggleExpanded}
		onCollapseChat={vm.collapseChat}
	/>
	{#if landscapeTab === 'illustrations'}
		<BroadcastIllustrationGrid
			layout="landscape"
			images={vm.programImages}
			timingIllustrations={vm.timingIllustrations}
			isRevealed={vm.isIllustrationRevealed}
			onToggleTiming={(checked) => {
				vm.timingIllustrations = checked;
				if (checked) vm.selectedImageId = null;
			}}
			onSelect={(id) => {
				vm.selectImage(id);
				vm.openPreviewLightbox();
			}}
		/>
	{/if}
	<BroadcastProgramTab
		{kind}
		{listeners}
		programItems={broadcast.items}
		programSegments={broadcast.segments}
		programLibrary={data.hostLibrary ?? []}
		{programCanEdit}
		programCurrentItemId={currentProgramItemId}
		{programDurationSeconds}
		{programElapsedSeconds}
		{programCurrentAudioSeconds}
		{programCanSwitch}
		onSwitchProgramItem={vm.hostSwitchItem}
		onAddProgramItems={vm.hostAddProgramItems}
		onRemoveProgramItem={vm.hostRemoveProgramItem}
		onReorderProgramItems={vm.hostReorderProgramItems}
		{onEditProgram}
		hideHeading={drawerMode}
		className={`${desktopTab === 'program' ? 'lg:flex' : 'lg:hidden'} ${
			mobileTab === 'program' ? 'max-lg:portrait:flex' : 'max-lg:portrait:hidden'
		} ${landscapeTab === 'program' ? 'max-lg:landscape:flex' : 'max-lg:landscape:hidden'}`}
	/>
	<BroadcastInfoPanel
		{kind}
		broadcastTitle={broadcast.title}
		hostName={broadcast.hostName}
		broadcastDescription={broadcast.description}
		programCount={broadcast.items.length}
		{programDurationSeconds}
		countdownLabel={vm.countdownLabel}
		{listeners}
		viewersCount={data.viewersCount}
		{participants}
		{canManage}
		{canModerateChat}
		{currentUserId}
		hostUserId={broadcast.hostUserId}
		chatEnabled={broadcast.chatEnabled}
		slowModeSeconds={broadcast.chatSlowModeSeconds ?? 0}
		{mutedUsers}
		bind:chatByRecording={vm.chatByRecording}
		skipReplayPauses={vm.skipReplayPauses}
		onSetSkipReplayPauses={vm.setSkipReplayPauses}
		replayOffline={vm.replayOffline}
		autoStart={broadcast.autoStart}
		{scheduledAtLabel}
		className={`${desktopTab === 'info' ? 'lg:flex' : 'lg:hidden'} ${
			mobileTab === 'info' ? 'max-lg:portrait:flex' : 'max-lg:portrait:hidden'
		} ${landscapeTab === 'info' ? 'max-lg:landscape:flex' : 'max-lg:landscape:hidden'}`}
		onSetChat={vm.hostSetChat}
		onSetSlowMode={vm.hostSetSlowMode}
		onMuteUser={(userId, durationMinutes) => void vm.hostMuteUser(userId, durationMinutes)}
		onUnmuteUser={vm.hostUnmuteUser}
		onEndBroadcast={requestEndBroadcast}
		onSetAutoStart={vm.hostSetAutoStart}
		hideHeading={drawerMode}
	/>
	{#if isHost && (desktopTab === 'bookmarks' || mobileTab === 'bookmarks' || landscapeTab === 'bookmarks')}
		<BroadcastBookmarksPanel
			bookmarks={displayedBookmarks}
			bind:showOnTimeline={vm.showBroadcastBookmarks}
			sharedClipFor={vm.sharedClipFor}
			onSeek={vm.seekBookmark}
			onShare={vm.shareBookmark}
			onTogglePublic={vm.toggleBookmarkPublic}
			onEdit={vm.editBookmark}
			onRemove={vm.removeBookmark}
			status={bookmarkStatus}
			hideHeading={drawerMode}
			className={`${desktopTab === 'bookmarks' ? 'lg:flex' : 'lg:hidden'} ${
				mobileTab === 'bookmarks' ? 'max-lg:portrait:flex' : 'max-lg:portrait:hidden'
			} ${landscapeTab === 'bookmarks' ? 'max-lg:landscape:flex' : 'max-lg:landscape:hidden'}`}
		/>
	{/if}
	<BroadcastDetailChatArea {vm} {data} {mobileTabOverride} />
</aside>
