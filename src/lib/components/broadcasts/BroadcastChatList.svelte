<script lang="ts">
	import { Copy, Pin, PinOff, Trash2, X } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';
	import type {
		BroadcastChatRowMessage,
		ChatMessageTimingSegment
	} from '$lib/broadcasts/chat-view';
	import type {
		BroadcastPinnedMessage,
		MuteDurationMinutes,
		MyBroadcastMute
	} from '$lib/broadcasts/domain';
	import type { BroadcastIllustration } from '$lib/broadcasts/illustrations';
	import type { BroadcastProgramMoment } from '$lib/broadcasts/moments';
	import BroadcastMessageRow from './BroadcastMessageRow.svelte';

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
		images: BroadcastIllustration[];
		moments: BroadcastProgramMoment[];
		reactionEmojis: string[];
		timingIllustrations: boolean;
		isRevealed: (image: BroadcastIllustration) => boolean;
		startedAt?: Date | string | null;
		replaySegments?: readonly ChatMessageTimingSegment[] | null;
		highlightedMessageId: string | null;
		canManage: boolean;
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
		onEditMessage: (id: string, body: string) => Promise<boolean>;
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
		images,
		moments,
		reactionEmojis,
		timingIllustrations,
		isRevealed,
		startedAt = null,
		replaySegments = null,
		highlightedMessageId,
		canManage,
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
		onEditMessage,
		onPin,
		onPurgeUser,
		onMuteUser,
		onUnmuteUser,
		onOpenImage,
		onLoadOlder
	}: Props = $props();

	let selectionMode = $state(false);
	let selectedMessageIds = $state<string[]>([]);
	let deletingSelection = $state(false);

	function enterSelectionMode(messageId: string) {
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

	function cancelSelection() {
		selectionMode = false;
		selectedMessageIds = [];
	}

	function copySelected() {
		const text = visibleMessages
			.filter((message) => selectedMessageIds.includes(message.id))
			.map((message) => message.body)
			.filter(Boolean)
			.join('\n');
		if (!text) return;
		void navigator.clipboard?.writeText(text).catch(() => {});
	}

	async function deleteSelected() {
		if (deletingSelection || selectedMessageIds.length === 0) return;
		deletingSelection = true;
		try {
			const ok = await onDeleteMany([...selectedMessageIds]);
			if (ok) cancelSelection();
		} finally {
			deletingSelection = false;
		}
	}
</script>

<div class="flex min-h-0 min-w-0 flex-1 flex-col {className}">
	{#if pinnedMessage}
		<div
			class="flex shrink-0 items-center gap-2 border-b border-primary/20 bg-primary/10 px-3 py-2 text-xs"
		>
			<Pin class="h-3.5 w-3.5 shrink-0 text-primary" />
			<button
				type="button"
				class="min-w-0 flex-1 text-left transition hover:opacity-85"
				onclick={() => onScrollToMessage(pinnedMessage.id)}
			>
				<span class="block truncate text-[10px] font-bold text-primary">
					{strings.broadcasts.pinnedBy(pinnedMessage.name)}
				</span>
				<span class="block truncate text-[11px] text-foreground">
					{pinnedMessage.body}
				</span>
			</button>
			{#if canManage && onPin}
				<button
					type="button"
					class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
					onclick={() => onPin(null)}
					title={strings.broadcasts.unpinTitle}
					aria-label={strings.broadcasts.unpinAria}
				>
					<PinOff class="h-3.5 w-3.5" />
				</button>
			{/if}
		</div>
	{/if}
	{#if chatNotice}
		<div
			class="shrink-0 border-b border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-700 dark:text-amber-300"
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
		onscroll={onScroll}
		class="chat-scroll flex min-h-0 min-w-0 flex-1 flex-col-reverse gap-2 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-3"
	>
		<div class="contents">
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
						{canManage}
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
						{onEditMessage}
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
	{#if selectionMode}
		<div class="flex shrink-0 items-center gap-2 border-t border-border/40 bg-card/95 px-3 py-2">
			<button
				type="button"
				class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
				onclick={cancelSelection}
				aria-label="Отменить выбор"><X class="h-4 w-4" /></button
			>
			<span class="min-w-0 flex-1 text-xs font-medium">Выбрано: {selectedMessageIds.length}</span>
			<button
				type="button"
				class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"
				onclick={copySelected}
				disabled={selectedMessageIds.length === 0}
				aria-label="Копировать выбранные сообщения"><Copy class="h-3.5 w-3.5" /></button
			>
			<button
				type="button"
				class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-destructive transition hover:bg-destructive/10 disabled:opacity-40"
				onclick={() => void deleteSelected()}
				disabled={selectedMessageIds.length === 0 || deletingSelection}
				aria-label="Удалить выбранные сообщения"><Trash2 class="h-3.5 w-3.5" /></button
			>
		</div>
	{/if}
</div>
