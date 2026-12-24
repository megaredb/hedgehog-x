<script lang="ts">
	import { onMount } from 'svelte';
	import { ChevronDown, Copy, Trash2, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import ChatPinnedBanner from '$lib/features/chat/ui/ChatPinnedBanner.svelte';
	import { isBroadcastChatReadOnly } from '$lib/entities/broadcast';
	import type { BroadcastChatRowMessage, ChatMessageTimingSegment } from '$lib/entities/broadcast';
	import type {
		BroadcastPinnedMessage,
		MuteDurationMinutes,
		MyBroadcastMute
	} from '$lib/entities/broadcast';
	import type { BroadcastIllustration } from '$lib/entities/broadcast';
	import type { BroadcastProgramMoment } from '$lib/entities/broadcast';
	import BroadcastMessageRow from '$lib/features/broadcasts/ui/BroadcastMessageRow.svelte';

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
		currentUserName?: string | null;
		mentionPattern: RegExp | null;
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
		currentUserName = null,
		mentionPattern,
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
	let seenMentionIds = $state<string[]>([]);
	const readOnly = $derived(isBroadcastChatReadOnly(kind));

	$effect(() => {
		if (!readOnly) return;
		if (selectionMode) selectionMode = false;
		if (selectedMessageIds.length > 0) selectedMessageIds = [];
	});

	const allMentionMessageIds = $derived.by(() => {
		const name = currentUserName?.trim();
		if (!name) return [];
		const special = '.*+?^$()|[]{}' + String.fromCharCode(92);
		const escaped = name
			.split('')
			.map((char) => (special.includes(char) ? String.fromCharCode(92) + char : char))
			.join('');
		const re = new RegExp(`@${escaped}(?=\\s|$|[.,!?;:])`, 'u');
		return visibleMessages.filter((message) => re.test(message.body)).map((message) => message.id);
	});
	const remainingMentionIds = $derived(
		allMentionMessageIds.filter((id) => !seenMentionIds.includes(id))
	);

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
		const id = remainingMentionIds[0];
		if (!id) return;
		seenMentionIds = [...seenMentionIds, id];
		void onScrollToMessage(id);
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
			<div
				class="pointer-events-none absolute inset-0 flex flex-col justify-end gap-2 px-3 py-3"
				aria-hidden="true"
			>
				{#each [72, 56, 84, 64, 48] as width, index (index)}
					<div class="flex items-start gap-2">
						<div class="h-8 w-8 shrink-0 animate-pulse rounded-full bg-muted"></div>
						<div class="h-12 animate-pulse rounded-2xl bg-muted" style={`width: ${width}%`}></div>
					</div>
				{/each}
			</div>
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
	{#if !selectionMode}
		<div class="pointer-events-none absolute right-3 bottom-3 z-20 flex flex-col gap-2">
			{#if remainingMentionIds.length > 0}
				<button
					type="button"
					class="pointer-events-auto relative flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-card/95 text-base font-semibold text-foreground shadow-lg backdrop-blur transition hover:bg-muted"
					onclick={jumpToNextMention}
					aria-label="Перейти к следующему упоминанию"
					>@<span
						class="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white"
						>{remainingMentionIds.length}</span
					>
				</button>
			{/if}
			{#if awayFromBottom}
				<button
					type="button"
					class="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-card/95 text-foreground shadow-lg backdrop-blur transition hover:bg-muted"
					onclick={jumpToBottom}
					aria-label="Перейти в конец чата"><ChevronDown class="h-4 w-4" /></button
				>
			{/if}
		</div>
	{/if}
</div>
