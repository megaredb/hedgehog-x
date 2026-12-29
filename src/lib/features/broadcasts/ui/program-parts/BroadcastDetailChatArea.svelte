<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { broadcastChatCapabilities, recentEmojisFromSentBodies } from '$lib/entities/broadcast';
	import BroadcastChatList from '$lib/features/broadcasts/ui/BroadcastChatList.svelte';
	import BroadcastChatComposer from '$lib/features/broadcasts/ui/BroadcastChatComposer.svelte';
	import BroadcastDonationMethods from '$lib/features/broadcasts/ui/BroadcastDonationMethods.svelte';
	import BroadcastEmojiPicker from '$lib/features/broadcasts/ui/BroadcastEmojiPicker.svelte';
	import BroadcastMentionPicker from '$lib/features/broadcasts/ui/BroadcastMentionPicker.svelte';
	import BroadcastIllustrationPicker from '$lib/features/broadcasts/ui/BroadcastIllustrationPicker.svelte';
	import BroadcastMomentPicker from '$lib/features/broadcasts/ui/BroadcastMomentPicker.svelte';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import type { BroadcastPageData } from '$lib/server/broadcasts-page';
	import type { useBroadcastPage } from '$lib/features/broadcasts/model/page-controller.svelte';

	type BroadcastDetailVm = ReturnType<typeof useBroadcastPage>;

	interface Props {
		vm: BroadcastDetailVm;
		data: BroadcastPageData;
		mobileTabOverride?:
			'overview' | 'illustrations' | 'chat' | 'program' | 'info' | 'bookmarks' | null;
	}

	let { vm, data, mobileTabOverride = null }: Props = $props();

	const broadcast = $derived(vm.broadcast);
	const kind = $derived(vm.kind);
	const desktopTab = $derived(vm.desktopTab);
	const mobileTab = $derived(mobileTabOverride ?? vm.mobileTab);
	const landscapeTab = $derived(vm.landscapeTab);
	const canManage = $derived(vm.canManage);
	const chatOpen = $derived(vm.chatOpen);
	const myMute = $derived(vm.myMute);
	const support = $derived(vm.support);
	const visibleMessages = $derived(vm.visibleMessages);
	const newestMessages = $derived(vm.newestMessages);
	const pinnedMessage = $derived(vm.pinnedMessage);
	const currentUserId = $derived(vm.currentUserId);
	const mentionPattern = $derived(vm.mentionPattern);
	const highlightedMessageId = $derived(vm.highlightedMessageId);
	const clipSaveStatus = $derived(vm.clipSaveStatus);
	const hasMoreMessages = $derived(vm.hasMoreMessages);
	const loadingOlder = $derived(vm.loadingOlder);
	const sending = $derived(vm.sending);
	const chatError = $derived(vm.chatError);
	const showLinkHint = $derived(vm.showLinkHint);
	const pendingLink = $derived(vm.pendingLink);
	const pendingPreview = $derived(vm.pendingPreview);
	const pendingIllustrations = $derived(vm.pendingIllustrations);
	const pendingMoments = $derived(vm.pendingMoments);
	const replyToMessage = $derived(vm.replyToMessage);
	const selectedIllustrationIds = $derived(vm.selectedIllustrationIds);
	const filteredParticipants = $derived(vm.filteredParticipants);
	const slowModeWaitSeconds = $derived(vm.slowModeWaitSeconds);
	const MAX_CHAT = $derived(vm.MAX_CHAT);
	const chatCapabilities = $derived(
		broadcastChatCapabilities({ kind, chatOpen, muted: Boolean(myMute), canManage })
	);
	const canModerateChat = $derived(chatCapabilities.canModerate);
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
</script>

{#if vm.mentionMode === 'users' && vm.mentionSource === 'typing'}
	<BroadcastMentionPicker
		participants={filteredParticipants}
		activeIndex={vm.mentionActiveIndex}
		onHover={(index) => (vm.mentionActiveIndex = index)}
		onSelect={vm.insertUserMention}
		className={`${mobileTab !== 'chat' ? 'max-lg:portrait:hidden' : ''} ${
			landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''
		}`}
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
		{mentionPattern}
		images={vm.programImages}
		moments={vm.broadcastMoments}
		reactionEmojis={data.chatAssets.reactionEmojis}
		timingIllustrations={vm.timingIllustrations}
		isRevealed={vm.isIllustrationRevealed}
		startedAt={broadcast.startedAt}
		replaySegments={vm.replaySegments}
		{highlightedMessageId}
		mentionUnreadIds={vm.mentionUnreadIds}
		onMentionRead={vm.markMentionRead}
		{canModerateChat}
		canSaveClips={data.subscribed || data.isAdmin}
		{clipSaveStatus}
		{hasMoreMessages}
		{loadingOlder}
		className={`${desktopTab !== 'chat' ? 'lg:hidden' : ''} ${
			mobileTab !== 'chat' ? 'max-lg:portrait:hidden' : ''
		} ${landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''}`}
		onScroll={vm.handleChatScroll}
		onScrollToMessage={vm.scrollToMessage}
		onBookmarkClipId={vm.bookmarkClipId}
		isOwnSharedClip={vm.isOwnSharedClip}
		onSaveSharedClip={vm.saveSharedClip}
		onReact={vm.react}
		onReply={(message) => void vm.setReplyTo(message as Parameters<typeof vm.setReplyTo>[0])}
		onDelete={vm.deleteChatMessage}
		onDeleteMany={vm.deleteChatMessages}
		onStartEditMessage={(message) =>
			vm.startEditingMessage(message as Parameters<typeof vm.startEditingMessage>[0])}
		onPin={(messageId) => void vm.hostPinMessage(messageId)}
		onPurgeUser={vm.purgeUserMessages}
		onMuteUser={(userId, durationMinutes) => void vm.hostMuteUser(userId, durationMinutes)}
		onUnmuteUser={vm.hostUnmuteUser}
		onOpenImage={vm.openChatImageLightbox}
		onLoadOlder={vm.loadOlderMessages}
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
		isRevealed={vm.isIllustrationRevealed}
		{myMute}
		slowModeSeconds={broadcast.chatSlowModeSeconds ?? 0}
		{slowModeWaitSeconds}
		{canManage}
		className={`${desktopTab !== 'chat' ? 'lg:hidden' : ''} ${
			mobileTab !== 'chat' ? 'max-lg:portrait:hidden' : ''
		} ${landscapeTab !== 'chat' ? 'max-lg:landscape:hidden' : ''}`}
		onSend={vm.sendMessage}
		onInput={vm.handleChatInput}
		onPasteLink={vm.attachPastedLink}
		onKeydown={vm.handleChatKeydown}
		onSyncScroll={vm.syncInputScroll}
		onOpenUserPicker={() => vm.openUserPicker('button')}
		onOpenIllustrationPicker={vm.openIllustrationPicker}
		onOpenMomentPicker={vm.openMomentPicker}
		onOpenDonatePicker={vm.openDonatePicker}
		onClearReply={vm.clearReplyTo}
		onRemoveLink={vm.removePendingLink}
		onRemoveIllustration={vm.removePendingIllustration}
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

<!-- Composer pickers: modal on desktop / BottomDrawer on mobile via BaseModal.mobileDrawer -->
<BaseModal
	mobileDrawer
	open={vm.mentionMode === 'users' && vm.mentionSource === 'button'}
	title={strings.broadcasts.mentionUserBtn}
	onClose={() => (vm.mentionMode = null)}
>
	<BroadcastMentionPicker
		participants={filteredParticipants}
		activeIndex={vm.mentionActiveIndex}
		onHover={(index) => (vm.mentionActiveIndex = index)}
		onSelect={vm.insertUserMention}
		className="flex-col"
	/>
</BaseModal>

<BaseModal
	mobileDrawer
	open={vm.mentionMode === 'illustrations'}
	title={strings.broadcasts.attachIllustrationBtn}
	onClose={() => vm.cancelIllustrationPicker()}
>
	<BroadcastIllustrationPicker
		images={vm.programImages}
		selectedIds={selectedIllustrationIds}
		timingIllustrations={vm.timingIllustrations}
		isRevealed={vm.isIllustrationRevealed}
		onCancel={vm.cancelIllustrationPicker}
		onConfirm={vm.confirmIllustrationTags}
		onToggle={vm.toggleIllustrationTag}
	/>
</BaseModal>

<BaseModal
	mobileDrawer
	open={vm.mentionMode === 'moments'}
	title={strings.broadcasts.attachMomentBtn}
	onClose={() => vm.cancelMomentPicker()}
>
	<BroadcastMomentPicker
		moments={vm.broadcastMoments}
		selectedKeys={vm.selectedMomentKeys}
		onCancel={vm.cancelMomentPicker}
		onConfirm={vm.confirmMomentTags}
		onToggle={vm.toggleMomentKey}
	/>
</BaseModal>

<BaseModal
	mobileDrawer
	open={vm.mentionMode === 'donate'}
	title="Поддержать"
	onClose={() => (vm.mentionMode = null)}
>
	<BroadcastDonationMethods {support} />
</BaseModal>
