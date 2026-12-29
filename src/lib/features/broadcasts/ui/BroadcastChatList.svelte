<script lang="ts">
	import { onMount } from 'svelte';
	import { strings } from '$lib/shared/constants';
	import ChatPinnedBanner from '$lib/features/chat/ui/ChatPinnedBanner.svelte';
	import { isBroadcastChatReadOnly } from '$lib/entities/broadcast';
	import type {
		BroadcastChatRowMessage,
		BroadcastIllustration,
		BroadcastPinnedMessage,
		BroadcastProgramMoment,
		ChatMessageTimingSegment,
		MuteDurationMinutes,
		MyBroadcastMute
	} from '$lib/entities/broadcast';
	import BroadcastMessageRow from '$lib/features/broadcasts/ui/BroadcastMessageRow.svelte';
	import ChatListScrollButtons from './chat-parts/ChatListScrollButtons.svelte';
	import ChatListSelectionBar from './chat-parts/ChatListSelectionBar.svelte';
	import ChatListSkeleton from './chat-parts/ChatListSkeleton.svelte';
	import { selectedMessagesText } from './chat-parts/chatListHelpers';

	interface Props {
		messagesEl?: HTMLDivElement | null;
		visibleMessages: BroadcastChatRowMessage[];
		newestMessages: BroadcastChatRowMessage[];
		pinnedMessage?: BroadcastPinnedMessage | null;
		hostUserId?: string | null;
		kind: string;
		chatOpen: boolean;
		myMute?: MyBroadcastMute | null;
		mutedUserIds?: ReadonlySet<string>;
		chatNotice?: string | null;
		currentUserId: string | null;
		mentionPattern: RegExp | null;
		mentionUnreadIds: string[];
		onMentionRead: (id: string) => void;
		images: BroadcastIllustration[];
		moments: BroadcastProgramMoment[];
		reactionEmojis: string[];
		timingIllustrations: boolean;
		isRevealed: (image: BroadcastIllustration) => boolean;
		startedAt?: Date | string | null;
		replaySegments?: readonly ChatMessageTimingSegment[] | null;
		highlightedMessageId: string | null;
		canModerateChat: boolean;
		canSaveClips: boolean;
		clipSaveStatus: Record<string, string>;
		hasMoreMessages: boolean;
		loadingOlder: boolean;
		className?: string;
		onScroll: (event: Event) => void;
		onScrollToMessage: (id: string | null) => void;
		onBookmarkClipId: (link: string) => string | null;
		isOwnSharedClip: (id: string) => boolean;
		onSaveSharedClip: (id: string) => void;
		onReact: (id: string, emoji: string) => void;
		onReply: (message: BroadcastChatRowMessage) => void;
		onDelete: (id: string) => void;
		onDeleteMany: (ids: string[]) => Promise<boolean>;
		onStartEditMessage: (message: BroadcastChatRowMessage) => void;
		onPin?: (messageId: string | null) => void;
		onPurgeUser?: (userId: string, name: string) => void | Promise<boolean>;
		onMuteUser?: (userId: string, durationMinutes: MuteDurationMinutes, name: string) => void;
		onUnmuteUser?: (userId: string) => void;
		onOpenImage?: (media: { src: string; alt: string; caption: string | null }) => void;
		onLoadOlder: () => void;
	}

	let {
		messagesEl = $bindable(null),
		visibleMessages,
		newestMessages,
		pinnedMessage = null,
		hostUserId = null,
		kind,
		chatOpen,
		myMute = null,
		mutedUserIds,
		chatNotice = null,
		currentUserId,
		mentionPattern,
		mentionUnreadIds,
		onMentionRead,
		images,
		moments,
		reactionEmojis,
		timingIllustrations,
		isRevealed,
		startedAt = null,
		replaySegments = null,
		highlightedMessageId,
		canModerateChat,
		canSaveClips,
		clipSaveStatus,
		hasMoreMessages,
		loadingOlder,
		className = '',
		onScroll,
		onScrollToMessage,
		onBookmarkClipId,
		isOwnSharedClip,
		onSaveSharedClip,
		onReact,
		onReply,
		onDelete,
		onDeleteMany,
		onStartEditMessage,
		onPin,
		onPurgeUser,
		onMuteUser,
		onUnmuteUser,
		onOpenImage,
		onLoadOlder
	}: Props = $props();

	let selectionMode = $state(false);
	// Messages are present in SSR HTML, but the browser can paint before the stream
	// finishes and then shift the viewport when they arrive. Keep the server-rendered
	// rows layout-stable (invisible with a reserved skeleton) until hydration, then
	// reveal them without changing geometry — removes RESP-05 CLS at 1024px.
	let hydrated = $state(false);
	onMount(() => {
		hydrated = true;
	});
	let selectedMessageIds = $state<string[]>([]);
	let deletingSelection = $state(false);
	let awayFromBottom = $state(false);
	const readOnly = $derived(isBroadcastChatReadOnly(kind));

	$effect(() => {
		if (!readOnly) return;
		if (selectionMode) selectionMode = false;
		if (selectedMessageIds.length > 0) selectedMessageIds = [];
	});

	$effect(() => {
		if (typeof IntersectionObserver === 'undefined') return;
		const root = messagesEl;
		const ids = mentionUnreadIds;
		if (!root || ids.length === 0) return;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (!entry.isIntersecting) continue;
					const messageId = entry.target.getAttribute('data-message-id');
					if (messageId) onMentionRead(messageId);
				}
			},
			{ root, threshold: 0.55 }
		);
		for (const id of ids) {
			const element = root.querySelector<HTMLElement>('[data-message-id="' + id + '"]');
			if (element) observer.observe(element);
		}
		return () => observer.disconnect();
	});

	function enterSelectionMode(messageId: string) {
		if (readOnly) return;
		selectionMode = true;
		if (!selectedMessageIds.includes(messageId)) {
			selectedMessageIds = [...selectedMessageIds, messageId];
		}
	}

	function toggleSelected(messageId: string) {
		selectedMessageIds = selectedMessageIds.includes(messageId)
			? selectedMessageIds.filter((id) => id !== messageId)
			: [...selectedMessageIds, messageId];
	}

	function handleChatScrollEvent(event: Event) {
		onScroll(event);
		const el = event.currentTarget as HTMLDivElement;
		awayFromBottom = el.scrollTop < -48;
	}

	function jumpToBottom() {
		awayFromBottom = false;
		messagesEl?.scrollTo({ top: 0, behavior: 'smooth' });
	}

	function jumpToNextMention() {
		const id = mentionUnreadIds[0];
		if (!id) return;
		void onScrollToMessage(id);
	}

	function cancelSelection() {
		selectionMode = false;
		selectedMessageIds = [];
	}

	function copySelected() {
		const text = selectedMessagesText(visibleMessages, selectedMessageIds);
		if (!text) return;
		void navigator.clipboard?.writeText(text).catch(() => {});
	}

	async function deleteSelected() {
		if (readOnly || deletingSelection || selectedMessageIds.length === 0) return;
		deletingSelection = true;
		try {
			const ok = await onDeleteMany([...selectedMessageIds]);
			if (ok) cancelSelection();
		} finally {
			deletingSelection = false;
		}
	}
</script>

<div class="relative flex min-h-0 min-w-0 flex-1 flex-col {className}">
	<ChatPinnedBanner
		{pinnedMessage}
		{canModerateChat}
		pinnedBy={strings.broadcasts.pinnedBy}
		unpinTitle={strings.broadcasts.unpinTitle}
		unpinAria={strings.broadcasts.unpinAria}
		onJump={onScrollToMessage}
		onUnpin={onPin ? () => onPin(null) : undefined}
	/>
	{#if chatNotice}
		<div
			class="shrink-0 border-b border-warning-500/25 bg-warning-500/10 px-3 py-1.5 text-[11px] text-warning-700 dark:text-warning-300"
			role="status"
		>
			{chatNotice}
		</div>
	{/if}

	<div
		bind:this={messagesEl}
		role="log"
		aria-live="polite"
		aria-relevant="additions"
		aria-label={strings.broadcasts.chatMessagesAria}
		onscroll={handleChatScrollEvent}
		class="chat-scroll relative flex min-h-0 min-w-0 flex-1 flex-col-reverse gap-2 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-3"
	>
		{#if !hydrated}
			<ChatListSkeleton />
		{/if}
		<div class="contents {hydrated ? '' : 'invisible'}">
			<div class="contents">
				{#if visibleMessages.length === 0}<p
						class="py-10 text-center text-xs text-muted-foreground"
					>
						{kind === 'scheduled' && !chatOpen
							? strings.broadcasts.chatOpensOneHourBefore
							: strings.broadcasts.chatEmptyFirst}
					</p>{/if}
				{#each newestMessages as message (message.id)}
					<BroadcastMessageRow
						{message}
						{kind}
						{currentUserId}
						{mentionPattern}
						{images}
						{moments}
						{reactionEmojis}
						{timingIllustrations}
						{isRevealed}
						{startedAt}
						{replaySegments}
						{highlightedMessageId}
						pinnedMessageId={pinnedMessage?.id ?? null}
						{hostUserId}
						{chatOpen}
						{myMute}
						isAuthorMuted={Boolean(message.userId && mutedUserIds?.has(message.userId))}
						{canModerateChat}
						{canSaveClips}
						{clipSaveStatus}
						{onScrollToMessage}
						{onBookmarkClipId}
						{isOwnSharedClip}
						{onSaveSharedClip}
						{onReact}
						{onReply}
						{onDelete}
						onToggleSelect={toggleSelected}
						onSelectMessage={enterSelectionMode}
						{selectionMode}
						selected={selectedMessageIds.includes(message.id)}
						{onStartEditMessage}
						{onPin}
						{onPurgeUser}
						{onMuteUser}
						{onUnmuteUser}
						{onOpenImage}
					/>
				{/each}
				{#if hasMoreMessages}
					<button
						type="button"
						class="mx-auto rounded-full border border-border/40 bg-background/70 px-3 py-1 text-[10px] text-muted-foreground transition hover:bg-muted"
						onclick={onLoadOlder}
						disabled={loadingOlder}
					>
						{loadingOlder ? strings.profile.loadingEllipsis : strings.broadcasts.loadOlderBtn}
					</button>
				{/if}
			</div>
		</div>
	</div>
	{#if selectionMode && !readOnly}
		<ChatListSelectionBar
			count={selectedMessageIds.length}
			deleting={deletingSelection}
			onCancel={cancelSelection}
			onCopy={copySelected}
			onDelete={() => void deleteSelected()}
		/>
	{/if}
	{#if !selectionMode}
		<ChatListScrollButtons
			mentionCount={mentionUnreadIds.length}
			{awayFromBottom}
			onNextMention={jumpToNextMention}
			onJumpToBottom={jumpToBottom}
		/>
	{/if}
</div>
