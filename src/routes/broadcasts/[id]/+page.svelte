<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	import { strings } from '$lib/constants/strings';
	import { page } from '$app/state';
	import { audioStore } from '$lib/audio-store.svelte';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import ImageLightbox from '$lib/components/ui/lightbox/ImageLightbox.svelte';
	import BookmarkEditorModal from '$lib/components/bookmarks/BookmarkEditorModal.svelte';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import { X } from '@lucide/svelte';
	import BroadcastChatList from '$lib/components/broadcasts/BroadcastChatList.svelte';
	import { broadcastChatCapabilities } from '$lib/broadcasts/chat-capabilities';
	import BroadcastDonationMethods from '$lib/components/broadcasts/BroadcastDonationMethods.svelte';
	import BroadcastIllustrationPicker from '$lib/components/broadcasts/BroadcastIllustrationPicker.svelte';
	import BroadcastMomentPicker from '$lib/components/broadcasts/BroadcastMomentPicker.svelte';
	import BroadcastInfoPanel from '$lib/components/broadcasts/BroadcastInfoPanel.svelte';
	import BroadcastProgramTab from '$lib/components/broadcasts/BroadcastProgramTab.svelte';
	import BroadcastAccessGate from '$lib/components/broadcasts/BroadcastAccessGate.svelte';
	import BroadcastMobileTabs from '$lib/components/broadcasts/BroadcastMobileTabs.svelte';
	import BroadcastLandscapeTabs from '$lib/components/broadcasts/BroadcastLandscapeTabs.svelte';
	import BroadcastDesktopTabs from '$lib/components/broadcasts/BroadcastDesktopTabs.svelte';
	import BroadcastCollapsedControls from '$lib/components/broadcasts/BroadcastCollapsedControls.svelte';
	import BroadcastMentionPicker from '$lib/components/broadcasts/BroadcastMentionPicker.svelte';
	import BroadcastStage from '$lib/components/broadcasts/BroadcastStage.svelte';
	import BroadcastMobileIllustrations from '$lib/components/broadcasts/BroadcastMobileIllustrations.svelte';
	import BroadcastLandscapeIllustrations from '$lib/components/broadcasts/BroadcastLandscapeIllustrations.svelte';
	import BroadcastBookmarksPanel from '$lib/components/broadcasts/BroadcastBookmarksPanel.svelte';
	import BroadcastChatComposer from '$lib/components/broadcasts/BroadcastChatComposer.svelte';
	import BroadcastEmojiPicker from '$lib/components/broadcasts/BroadcastEmojiPicker.svelte';
	import { recentEmojisFromSentBodies } from '$lib/broadcasts/chat-assets';
	import type { PageData } from './$types';

	import { useBroadcastPage } from './page-controller.svelte';
	let { data }: { data: PageData } = $props();
	const vm = useBroadcastPage(() => data);
	let endBroadcastConfirmOpen = $state(false);
	let endingBroadcast = $state(false);
	const broadcast = $derived(vm.broadcast);
	const bookmarkStatus = $derived(vm.bookmarkStatus);
	const clipSaveStatus = $derived(vm.clipSaveStatus);
	const bookmarkEditTarget = $derived(vm.bookmarkEditTarget);
	const bookmarkBusy = $derived(vm.bookmarkBusy);
	const kind = $derived(vm.kind);
	const listeners = $derived(vm.listeners);
	const participants = $derived(vm.participants);
	const support = $derived(vm.support);
	const chatError = $derived(vm.chatError);
	const showLinkHint = $derived(vm.showLinkHint);
	const pendingLink = $derived(vm.pendingLink);
	const selectedIllustrationIds = $derived(vm.selectedIllustrationIds);
	const pendingIllustrations = $derived(vm.pendingIllustrations);
	const pendingMoments = $derived(vm.pendingMoments);
	const replyToMessage = $derived(vm.replyToMessage);
	const pendingPreview = $derived(vm.pendingPreview);
	const sending = $derived(vm.sending);
	const desktopTab = $derived(vm.desktopTab);
	const mobileTab = $derived(vm.mobileTab);
	const landscapeTab = $derived(vm.landscapeTab);
	const isExpanded = $derived(vm.isExpanded);
	const hasPlayer = $derived(vm.hasPlayer);
	const isChatCollapsed = $derived(vm.isChatCollapsed);
	const hasMoreMessages = $derived(vm.hasMoreMessages);
	const loadingOlder = $derived(vm.loadingOlder);
	const highlightedMessageId = $derived(vm.highlightedMessageId);
	const filteredParticipants = $derived(vm.filteredParticipants);
	const mentionPattern = $derived(vm.mentionPattern);
	const isCurrentBroadcast = $derived(vm.isCurrentBroadcast);
	const timeUntilStart = $derived(vm.timeUntilStart);
	const chatOpen = $derived(vm.chatOpen);
	const scheduledAtLabel = $derived(vm.scheduledAtLabel);
	const countdownLabel = $derived(vm.countdownLabel);
	const currentProgramItemId = $derived(vm.currentProgramItemId);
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
	const canZoom = $derived(vm.canZoom);
	const isHost = $derived(vm.isHost);
	const canManage = $derived(vm.canManage);
	const programCanSwitch = $derived(canManage && Boolean(broadcast.hostUserId) && kind === 'live');
	const programCanEdit = $derived(canManage && kind === 'live');
	const displayedBookmarks = $derived(vm.displayedBookmarks);
	const forcedImage = $derived(vm.forcedImage);
	const visibleMessages = $derived(vm.visibleMessages);
	function toggleEmojiPicker() {
		if (vm.mentionMode === 'emoji') {
			vm.mentionMode = null;
			return;
		}
		vm.attachMenuOpen = false;
		vm.mentionMode = 'emoji';
	}

	function closeEmojiPicker() {
		if (vm.mentionMode === 'emoji') vm.mentionMode = null;
	}
	const previewImage = $derived(vm.previewImage);
	const lightboxMedia = $derived(vm.lightboxMedia);
	const pinnedMessage = $derived(vm.pinnedMessage);
	const myMute = $derived(vm.myMute);
	const chatCapabilities = $derived(
		broadcastChatCapabilities({ kind, chatOpen, muted: Boolean(myMute), canManage })
	);
	const canModerateChat = $derived(chatCapabilities.canModerate);
	const mutedUsers = $derived(vm.mutedUsers);
	const slowModeWaitSeconds = $derived(vm.slowModeWaitSeconds);
	const newestMessages = $derived(vm.newestMessages);
	const currentUserId = $derived(vm.currentUserId);
	const recentEmojiBodies = $derived(
		visibleMessages
			.filter((message) => message.userId === currentUserId)
			.map((message) => message.body)
	);
	const recentEmojis = $derived(recentEmojisFromSentBodies(recentEmojiBodies));
	const recentStickerIds = $derived.by(() => {
		const out: string[] = [];
		for (const message of [...visibleMessages].reverse()) {
			if (message.userId !== currentUserId || !message.sticker) continue;
			if (!out.includes(message.sticker.id)) out.push(message.sticker.id);
		}
		return out.slice(0, 24);
	});
	const recentGifIds = $derived.by(() => {
		const out: string[] = [];
		for (const message of [...visibleMessages].reverse()) {
			if (message.userId !== currentUserId || !message.gif) continue;
			if (!out.includes(message.gif.id)) out.push(message.gif.id);
		}
		return out.slice(0, 24);
	});
	const MAX_CHAT = $derived(vm.MAX_CHAT);
	const setMobileTab = vm.setMobileTab;
	const setDesktopTab = vm.setDesktopTab;
	const collapseChat = vm.collapseChat;
	const showChat = vm.showChat;
	const setLandscapeTab = vm.setLandscapeTab;
	const openDonatePicker = vm.openDonatePicker;
	const syncInputScroll = vm.syncInputScroll;
	const isIllustrationRevealed = vm.isIllustrationRevealed;
	const selectImage = vm.selectImage;
	const sharedClipFor = vm.sharedClipFor;
	const bookmarkClipId = vm.bookmarkClipId;
	const saveSharedClip = vm.saveSharedClip;
	const isOwnSharedClip = vm.isOwnSharedClip;
	const seekBookmark = vm.seekBookmark;
	const shareBookmark = vm.shareBookmark;
	const toggleBookmarkPublic = vm.toggleBookmarkPublic;
	const editBookmark = vm.editBookmark;
	const saveBookmarkEdit = vm.saveBookmarkEdit;
	const removeBookmark = vm.removeBookmark;
	const loadOlderMessages = vm.loadOlderMessages;
	const setReplyTo = vm.setReplyTo;
	const clearReplyTo = vm.clearReplyTo;
	const handleChatScroll = vm.handleChatScroll;
	const scrollToMessage = vm.scrollToMessage;
	const attachPastedLink = vm.attachPastedLink;
	const removePendingLink = vm.removePendingLink;
	const insertUserMention = vm.insertUserMention;
	const openUserPicker = vm.openUserPicker;
	const openIllustrationPicker = vm.openIllustrationPicker;
	const toggleIllustrationTag = vm.toggleIllustrationTag;
	const cancelIllustrationPicker = vm.cancelIllustrationPicker;
	const confirmIllustrationTags = vm.confirmIllustrationTags;
	const removePendingIllustration = vm.removePendingIllustration;
	const handleChatKeydown = vm.handleChatKeydown;
	const handleChatInput = vm.handleChatInput;
	const startListening = vm.startListening;
	const hostSetChat = vm.hostSetChat;
	const hostSetAutoStart = vm.hostSetAutoStart;
	const hostSetSlowMode = vm.hostSetSlowMode;
	const hostPinMessage = vm.hostPinMessage;
	const hostMuteUser = vm.hostMuteUser;
	const hostUnmuteUser = vm.hostUnmuteUser;
	const openPreviewLightbox = vm.openPreviewLightbox;
	const openChatImageLightbox = vm.openChatImageLightbox;
	const hostStartBroadcast = vm.hostStartBroadcast;
	const hostEndBroadcast = vm.hostEndBroadcast;

	function requestEndBroadcast() {
		endBroadcastConfirmOpen = true;
	}

	async function confirmEndBroadcast() {
		if (endingBroadcast) return;
		endingBroadcast = true;
		try {
			const ok = await hostEndBroadcast();
			if (ok !== false) endBroadcastConfirmOpen = false;
		} finally {
			endingBroadcast = false;
		}
	}

	function cancelEndBroadcast() {
		if (!endingBroadcast) endBroadcastConfirmOpen = false;
	}
	const deleteChatMessage = vm.deleteChatMessage;
	const sendMessage = vm.sendMessage;
	const react = vm.react;
	const handleExpandedKeydown = vm.handleExpandedKeydown;
	const toggleExpanded = vm.toggleExpanded;
</script>

<svelte:window onkeydown={handleExpandedKeydown} />

<svelte:head>
	<title>{pageTitle(`${broadcast.title} — ${strings.broadcasts.detailTitleSuffix}`)}</title>
	<meta name="description" content={broadcast.description ?? strings.broadcasts.liveMetaFallback} />
	<meta property="og:type" content="website" />
	<meta property="og:title" content={broadcast.title + ' — Hedgehog X'} />
	<meta
		property="og:description"
		content={broadcast.description ?? strings.broadcasts.liveMetaFallback}
	/>
	<meta
		property="og:image"
		content={new URL(broadcast.coverUrl ?? '/logo.webp', page.url.origin).href}
	/>
	<meta property="og:url" content={page.url.href} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={broadcast.title + ' — Hedgehog X'} />
	<meta
		name="twitter:image"
		content={new URL(broadcast.coverUrl ?? '/logo.webp', page.url.origin).href}
	/>
</svelte:head>

<div
	class="broadcast-shell relative overflow-hidden bg-black"
	class:has-player={hasPlayer}
	class:is-expanded={isExpanded}
>
	<BlurhashImage
		src={null}
		alt=""
		blurhash={broadcast.coverBlurhash ?? broadcast.volumeBlurhash}
		class="pointer-events-none absolute inset-0 h-full w-full scale-110 opacity-55 blur-2xl"
	/>
	<div class="pointer-events-none absolute inset-0 bg-black/35"></div>

	{#if data.isAuthenticated && (data.canWatch || vm.offlineReplayActive)}
		<h1 class="sr-only">{broadcast.title}</h1>
	{/if}

	{#if forcedImage}
		<div
			class="absolute bottom-3 left-3 z-50 w-44 overflow-hidden rounded-xl border border-white/25 bg-black/70 shadow-2xl backdrop-blur-md"
		>
			<img
				src={forcedImage.imageUrl}
				alt={forcedImage.caption ?? strings.broadcasts.illustrationFallback}
				class="h-28 w-full object-cover"
			/>
			<div class="p-2 text-[10px] leading-tight text-white/85">
				{strings.broadcasts.forcedImageCaption(
					forcedImage.caption ?? strings.broadcasts.illustrationFallback,
					broadcast.hostName ?? strings.broadcasts.hostFallback
				)}
			</div>
		</div>
	{/if}

	{#if !data.isAuthenticated}
		<BroadcastAccessGate mode="auth" {broadcast} {kind} />
	{:else if !data.canWatch && !vm.offlineReplayActive}
		<BroadcastAccessGate mode="subscribe" {broadcast} {kind} />
	{:else if kind === 'ended'}
		<div
			class="relative z-10 flex h-full min-h-0 items-center justify-center p-2 sm:p-3"
			role="region"
			aria-label={strings.broadcasts.broadcastEndedTitle}
		>
			<div class="relative flex h-full w-full max-w-4xl items-center justify-center">
				<img
					src={broadcast.coverUrl ?? '/logo.webp'}
					alt={broadcast.coverUrl ? broadcast.title : strings.broadcasts.coverAlt}
					class="h-auto max-h-full w-auto max-w-full rounded-2xl object-contain shadow-[0_20px_80px_rgba(0,0,0,0.55)]"
				/>
				<div
					class="absolute top-1/2 left-1/2 z-20 w-[min(88vw,30rem)] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-white/20 bg-black/55 px-5 py-6 text-center text-white shadow-2xl backdrop-blur-md sm:px-8 sm:py-8"
				>
					<p class="text-[10px] font-bold tracking-[0.18em] text-white/75 uppercase">
						{strings.broadcasts.statusEnded}
					</p>
					<p class="mt-2 text-2xl font-black tracking-tight sm:text-4xl">
						{strings.broadcasts.broadcastEndedTitle}
					</p>
					<p class="mt-3 text-xs text-white/75 sm:text-sm">{broadcast.title}</p>
				</div>
			</div>
		</div>
	{:else}
		{#if isChatCollapsed}
			<BroadcastCollapsedControls
				{isExpanded}
				onToggleExpanded={toggleExpanded}
				onShowChat={showChat}
			/>
		{/if}
		<BroadcastMobileTabs
			{mobileTab}
			{isHost}
			{isExpanded}
			onSelect={setMobileTab}
			onToggleExpanded={toggleExpanded}
		/>
		<div
			class="relative z-10 flex h-full min-h-0 flex-col gap-2 p-2 pt-16 sm:gap-3 sm:p-3 sm:pt-16 lg:flex-row lg:pt-3 lg:pr-3 landscape:flex-row landscape:pt-2"
		>
			<BroadcastStage
				{previewImage}
				{mobileTab}
				images={vm.programImages}
				{canZoom}
				timingIllustrations={vm.timingIllustrations}
				broadcastTitle={broadcast.title}
				{kind}
				{countdownLabel}
				{scheduledAtLabel}
				{timeUntilStart}
				{canManage}
				autoStart={broadcast.autoStart}
				{isCurrentBroadcast}
				isPlaying={audioStore.isPlaying}
				hasQueue={audioStore.queue.length > 0}
				selectedImageId={vm.selectedImageId}
				isRevealed={isIllustrationRevealed}
				onToggleTiming={(checked) => {
					vm.timingIllustrations = checked;
					if (checked) vm.selectedImageId = null;
				}}
				onOpenLightbox={openPreviewLightbox}
				onStartListening={startListening}
				onStartBroadcast={hostStartBroadcast}
				onSelectImage={selectImage}
			/>
			{#if mobileTab === 'illustrations'}
				<BroadcastMobileIllustrations
					images={vm.programImages}
					timingIllustrations={vm.timingIllustrations}
					isRevealed={isIllustrationRevealed}
					onToggleTiming={(checked) => {
						vm.timingIllustrations = checked;
						if (checked) vm.selectedImageId = null;
					}}
					onSelect={(id) => {
						selectImage(id);
						openPreviewLightbox();
					}}
				/>
			{/if}

			{#if mobileTab === 'donate'}
				<div
					class="flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain rounded-2xl border border-border/50 bg-card/90 p-4 shadow-xl backdrop-blur-xl lg:hidden landscape:hidden"
				>
					<BroadcastDonationMethods {support} />
				</div>
			{/if}

			<aside
				class="relative flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/90 {isChatCollapsed
					? 'hidden'
					: ''} shadow-[0_18px_70px_rgba(0,0,0,0.45)] backdrop-blur-xl lg:w-[472px] lg:flex-none max-lg:landscape:w-[48%] max-lg:landscape:flex-none {mobileTab ===
					'overview' ||
				mobileTab === 'illustrations' ||
				mobileTab === 'donate'
					? 'max-lg:portrait:hidden'
					: ''}"
			>
				<BroadcastDesktopTabs
					{desktopTab}
					{isHost}
					{canManage}
					{kind}
					{isExpanded}
					onSelect={setDesktopTab}
					onEndBroadcast={requestEndBroadcast}
					onToggleExpanded={toggleExpanded}
					onCollapseChat={collapseChat}
				/>
				<BroadcastLandscapeTabs
					{landscapeTab}
					{isHost}
					{isExpanded}
					onSelect={setLandscapeTab}
					onToggleExpanded={toggleExpanded}
					onCollapseChat={collapseChat}
				/>
				{#if landscapeTab === 'illustrations'}
					<BroadcastLandscapeIllustrations
						images={vm.programImages}
						timingIllustrations={vm.timingIllustrations}
						isRevealed={isIllustrationRevealed}
						onToggleTiming={(checked) => {
							vm.timingIllustrations = checked;
							if (checked) vm.selectedImageId = null;
						}}
						onSelect={(id) => {
							selectImage(id);
							openPreviewLightbox();
						}}
					/>
				{:else if landscapeTab === 'donate'}
					<div
						class="hidden min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-3 max-lg:landscape:flex"
					>
						<BroadcastDonationMethods {support} />
					</div>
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
					className={`${desktopTab === 'program' ? 'lg:flex' : 'lg:hidden'} ${
						mobileTab === 'program' ? 'max-lg:portrait:flex' : 'max-lg:portrait:hidden'
					} ${landscapeTab === 'program' ? 'max-lg:landscape:flex' : 'max-lg:landscape:hidden'}`}
				/>
				<BroadcastInfoPanel
					{kind}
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
					onSetChat={hostSetChat}
					onSetSlowMode={hostSetSlowMode}
					onMuteUser={(userId, durationMinutes) => void hostMuteUser(userId, durationMinutes)}
					onUnmuteUser={hostUnmuteUser}
					onEndBroadcast={requestEndBroadcast}
					onSetAutoStart={hostSetAutoStart}
				/>
				{#if isHost && (desktopTab === 'bookmarks' || mobileTab === 'bookmarks' || landscapeTab === 'bookmarks')}
					<BroadcastBookmarksPanel
						bookmarks={displayedBookmarks}
						bind:showOnTimeline={vm.showBroadcastBookmarks}
						{sharedClipFor}
						onSeek={seekBookmark}
						onShare={shareBookmark}
						onTogglePublic={toggleBookmarkPublic}
						onEdit={editBookmark}
						onRemove={removeBookmark}
						status={bookmarkStatus}
						className={`${desktopTab === 'bookmarks' ? 'lg:flex' : 'lg:hidden'} ${
							mobileTab === 'bookmarks' ? 'max-lg:portrait:flex' : 'max-lg:portrait:hidden'
						} ${landscapeTab === 'bookmarks' ? 'max-lg:landscape:flex' : 'max-lg:landscape:hidden'}`}
					/>
				{/if}
				{#if vm.mentionMode === 'users'}
					<BroadcastMentionPicker
						participants={filteredParticipants}
						activeIndex={vm.mentionActiveIndex}
						onHover={(index) => (vm.mentionActiveIndex = index)}
						onSelect={insertUserMention}
						className={`${mobileTab !== 'chat' ? 'max-lg:portrait:hidden' : ''} ${
							landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''
						}`}
					/>
				{:else if vm.mentionMode === 'illustrations'}
					<BroadcastIllustrationPicker
						images={vm.programImages}
						selectedIds={selectedIllustrationIds}
						timingIllustrations={vm.timingIllustrations}
						isRevealed={isIllustrationRevealed}
						className={`${mobileTab !== 'chat' ? 'max-lg:portrait:hidden' : ''} ${
							landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''
						}`}
						onCancel={cancelIllustrationPicker}
						onConfirm={confirmIllustrationTags}
						onToggle={toggleIllustrationTag}
					/>
				{:else if vm.mentionMode === 'moments'}
					<BroadcastMomentPicker
						moments={vm.broadcastMoments}
						selectedKeys={vm.selectedMomentKeys}
						className={`${mobileTab !== 'chat' ? 'max-lg:portrait:hidden' : ''} ${
							landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''
						}`}
						onCancel={vm.cancelMomentPicker}
						onConfirm={vm.confirmMomentTags}
						onToggle={vm.toggleMomentKey}
					/>
				{:else if vm.mentionMode === 'emoji'}
					<div
						class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden {mobileTab !== 'chat'
							? 'max-lg:portrait:hidden'
							: ''} {landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''}"
					>
						<BroadcastEmojiPicker
							inline
							{recentEmojis}
							{recentStickerIds}
							{recentGifIds}
							stickerPacks={data.chatAssets.stickerPacks}
							gifPacks={data.chatAssets.gifPacks}
							onPick={vm.insertChatEmoji}
							onClose={closeEmojiPicker}
							onSendSticker={(id) => vm.sendChatAsset('sticker', id)}
							onSendGif={(id) => vm.sendChatAsset('gif', id)}
						/>
					</div>
				{:else if vm.mentionMode === 'donate'}
					<div
						class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-3 {mobileTab !==
						'chat'
							? 'max-lg:portrait:hidden'
							: ''} {landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''}"
					>
						<div class="mb-2 flex items-center justify-between gap-2">
							<button
								type="button"
								class="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
								onclick={() => (vm.mentionMode = null)}
								aria-label="Закрыть способы доната"><X class="h-4 w-4" /></button
							>
							<span class="text-xs font-semibold">Поддержать</span>
						</div>
						<BroadcastDonationMethods {support} />
					</div>
				{:else}
					<BroadcastChatList
						bind:messagesEl={vm.messagesEl}
						{visibleMessages}
						{newestMessages}
						{pinnedMessage}
						hostUserId={broadcast.hostUserId}
						{kind}
						{chatOpen}
						{myMute}
						mutedUserIds={vm.mutedUserIds}
						chatNotice={vm.chatNotice}
						{currentUserId}
						currentUserName={data.user?.name ?? null}
						{mentionPattern}
						images={vm.programImages}
						moments={vm.broadcastMoments}
						reactionEmojis={data.chatAssets.reactionEmojis}
						timingIllustrations={vm.timingIllustrations}
						isRevealed={isIllustrationRevealed}
						startedAt={broadcast.startedAt}
						replaySegments={vm.replaySegments}
						{highlightedMessageId}
						{canModerateChat}
						canSaveClips={data.subscribed || data.isAdmin}
						{clipSaveStatus}
						{hasMoreMessages}
						{loadingOlder}
						className={`${desktopTab !== 'chat' ? 'lg:hidden' : ''} ${
							mobileTab !== 'chat' ? 'max-lg:portrait:hidden' : ''
						} ${landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''}`}
						onScroll={handleChatScroll}
						onScrollToMessage={scrollToMessage}
						onBookmarkClipId={bookmarkClipId}
						{isOwnSharedClip}
						onSaveSharedClip={saveSharedClip}
						onReact={react}
						onReply={(message) => void setReplyTo(message as Parameters<typeof setReplyTo>[0])}
						onDelete={deleteChatMessage}
						onDeleteMany={vm.deleteChatMessages}
						onStartEditMessage={(message) =>
							vm.startEditingMessage(message as Parameters<typeof vm.startEditingMessage>[0])}
						onPin={(messageId) => void hostPinMessage(messageId)}
						onPurgeUser={vm.purgeUserMessages}
						onMuteUser={(userId, durationMinutes) => void hostMuteUser(userId, durationMinutes)}
						onUnmuteUser={hostUnmuteUser}
						onOpenImage={openChatImageLightbox}
						onLoadOlder={loadOlderMessages}
					/>
				{/if}
				{#if chatOpen && kind !== 'published'}
					<BroadcastChatComposer
						bind:chatText={vm.chatText}
						bind:chatInputEl={vm.chatInputEl}
						bind:attachMenuOpen={vm.attachMenuOpen}
						bind:attachMenuEl={vm.attachMenuEl}
						bind:inputMirrorEl={vm.inputMirrorEl}
						{mentionPattern}
						maxLength={MAX_CHAT}
						{sending}
						{chatError}
						{showLinkHint}
						{pendingLink}
						{pendingPreview}
						{pendingIllustrations}
						{pendingMoments}
						replyTo={replyToMessage}
						timingIllustrations={vm.timingIllustrations}
						isRevealed={isIllustrationRevealed}
						{myMute}
						slowModeSeconds={broadcast.chatSlowModeSeconds ?? 0}
						{slowModeWaitSeconds}
						{canManage}
						className={`${desktopTab !== 'chat' ? 'lg:hidden' : ''} ${
							mobileTab !== 'chat' ? 'max-lg:portrait:hidden' : ''
						} ${landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''}`}
						onSend={sendMessage}
						onInput={handleChatInput}
						onPasteLink={attachPastedLink}
						onKeydown={handleChatKeydown}
						onSyncScroll={syncInputScroll}
						onOpenUserPicker={() => openUserPicker('button')}
						onOpenIllustrationPicker={openIllustrationPicker}
						onOpenMomentPicker={vm.openMomentPicker}
						onOpenDonatePicker={openDonatePicker}
						onClearReply={clearReplyTo}
						onRemoveLink={removePendingLink}
						onRemoveIllustration={removePendingIllustration}
						onRemoveMoment={vm.removePendingMoment}
						stickerPacks={data.chatAssets.stickerPacks}
						gifPacks={data.chatAssets.gifPacks}
						onSendSticker={(id) => vm.sendChatAsset('sticker', id)}
						onSendGif={(id) => vm.sendChatAsset('gif', id)}
						{recentEmojiBodies}
						{recentStickerIds}
						{recentGifIds}
						editing={Boolean(vm.editingMessageId)}
						onCancelEdit={vm.cancelEditingMessage}
						onOpenEmojiPicker={toggleEmojiPicker}
						emojiPickerOpen={vm.mentionMode === 'emoji'}
					/>
				{:else if kind === 'published'}
					<div
						class="border-t border-border/40 p-3 text-center text-[11px] text-muted-foreground {mobileTab !==
						'chat'
							? 'max-lg:portrait:hidden'
							: ''} {landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''}"
					>
						{strings.broadcasts.replayChatNotice}
					</div>
				{/if}
			</aside>
		</div>
	{/if}
	{#if lightboxMedia}<ImageLightbox
			bind:open={vm.isLightboxOpen}
			src={lightboxMedia.src}
			alt={lightboxMedia.alt}
			caption={lightboxMedia.caption}
		/>{/if}
	<ConfirmModal
		open={endBroadcastConfirmOpen}
		title={strings.broadcasts.endBroadcastConfirmTitle}
		description={strings.broadcasts.endBroadcastConfirmDesc}
		confirmLabel={strings.broadcasts.endBroadcastConfirmLabel}
		destructive={true}
		confirming={endingBroadcast}
		onConfirm={() => void confirmEndBroadcast()}
		onCancel={cancelEndBroadcast}
	/>
	<BookmarkEditorModal
		bind:open={vm.bookmarkEditOpen}
		mode="edit"
		target={bookmarkEditTarget}
		saving={bookmarkBusy}
		saved={false}
		onSave={saveBookmarkEdit}
		onClose={() => {
			vm.bookmarkEditOpen = false;
			vm.editingBookmarkId = null;
		}}
	/>
</div>

<style>
	/*
	 * The broadcast shell must fit between the sticky mobile header and the
	 * in-flow GlobalPlayer. Both add safe-area padding on iOS:
	 *   header   = py-3 + 36px controls + 1px border + safe-area-inset-top;
	 *   player   = 48px cover + py-2 + safe-area-inset-bottom (+1px border
	 *              top/bottom from md up, where the mini-bar is still forced
	 *              by the media query below).
	 * Hard-coded heights that ignored the insets pushed the composer behind the
	 * player / home indicator.
	 * Custom properties keep the variants (live/replay/expanded/player) and
	 * breakpoints in one place.
	 */
	.broadcast-shell {
		--broadcast-safe-top: env(safe-area-inset-top, 0px);
		--broadcast-safe-bottom: env(safe-area-inset-bottom, 0px);
		--broadcast-header-height: calc(3.75rem + 1px + var(--broadcast-safe-top));
		--broadcast-mobile-player-height: calc(4rem + var(--broadcast-safe-bottom));
		--broadcast-desktop-player-height: 3.625rem;
		--broadcast-chrome-top: var(--broadcast-header-height);
		--broadcast-chrome-bottom: 0px;
		--broadcast-safe-top-padding: 0px;
		--broadcast-safe-bottom-padding: 0px;
		/* Extra top offset for absolute controls (mobile tabs, collapsed bar). */
		--broadcast-top-offset: 0px;

		height: calc(
			var(--app-height, 100dvh) - var(--broadcast-chrome-top) - var(--broadcast-chrome-bottom)
		);
		padding-top: var(--broadcast-safe-top-padding);
		padding-bottom: var(--broadcast-safe-bottom-padding);
	}

	/*
	 * Expanded hides AppNavigation in +layout.svelte, so the mobile header is
	 * no longer in flow. Reserve the top inset inside the shell and move the
	 * absolutely positioned tabs below the notch.
	 */
	.broadcast-shell.is-expanded {
		--broadcast-chrome-top: 0px;
		--broadcast-safe-top-padding: var(--broadcast-safe-top);
		--broadcast-top-offset: var(--broadcast-safe-top);
	}

	/* Below lg the header is visible and the mini player is in normal flow. */
	@media (max-width: 63.999rem) {
		.broadcast-shell.has-player {
			--broadcast-chrome-bottom: var(--broadcast-mobile-player-height);
		}
	}

	/* md..lg: the mini-bar is still forced on the broadcast page and has a border. */
	@media (min-width: 48rem) and (max-width: 63.999rem) {
		.broadcast-shell {
			--broadcast-mobile-player-height: calc(4rem + 2px + var(--broadcast-safe-bottom));
		}
	}

	/* From lg the sidebar replaces the header and the desktop player is in flow. */
	@media (min-width: 64rem) {
		.broadcast-shell {
			--broadcast-chrome-top: 0px;
			--broadcast-safe-top-padding: var(--broadcast-safe-top);
			--broadcast-top-offset: var(--broadcast-safe-top);
		}
		.broadcast-shell.has-player {
			--broadcast-chrome-bottom: var(--broadcast-desktop-player-height);
		}
	}

	/* No in-flow player: keep composer / bottom panels above the home indicator. */
	.broadcast-shell:not(.has-player) {
		--broadcast-safe-bottom-padding: var(--broadcast-safe-bottom);
	}

	/*
	 * Small landscape: the player rule below makes GlobalPlayer fixed over the
	 * stage, so it no longer occupies flow height. The chat column still needs
	 * the bottom inset reserved inside the shell.
	 */
	@media (max-width: 63.999rem) and (orientation: landscape) {
		.broadcast-shell.has-player {
			--broadcast-chrome-bottom: 0px;
			--broadcast-safe-bottom-padding: var(--broadcast-safe-bottom);
		}
	}

	@media (orientation: landscape) and (max-width: 1023px) {
		:global(body.broadcast-page) :global(.global-audio-player) {
			position: fixed;
			left: 0.5rem;
			bottom: 0.5rem;
			width: calc(52% - 1rem);
			z-index: 70;
			border: 1px solid var(--border);
			border-radius: 0.75rem;
			/* The top program bar is centered on the player's top edge. Clipping
			 * here cuts its 12px markers/cursor and range in half on mobile
			 * landscape (the desktop in-flow player only clips horizontally). */
			overflow: visible;
		}
	}

	@media (max-width: 1023px) {
		:global(body.broadcast-page) :global(.global-audio-player .player-desktop) {
			display: none !important;
		}
		:global(body.broadcast-page) :global(.global-audio-player .player-mobile) {
			display: block !important;
		}
	}

	@media (orientation: landscape) and (max-width: 1023px) {
		:global(body.broadcast-page.broadcast-chat-collapsed) :global(.global-audio-player) {
			width: calc(100% - 1rem);
		}
	}
</style>
