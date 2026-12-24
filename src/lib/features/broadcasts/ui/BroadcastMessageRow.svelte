<script lang="ts">
	import { fly } from 'svelte/transition';
	import { Check, MoreHorizontal } from '@lucide/svelte';
	import { isProtectedFromMute, type MuteDurationMinutes } from '$lib/entities/chat';
	import type { MyChatMute } from '$lib/entities/chat';
	import { isBroadcastChatReadOnly } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import {
		type BroadcastChatRowMessage,
		displayBody,
		linkFromText,
		splitMentions,
		type ChatMessageTimingSegment,
		type BroadcastIllustration,
		type BroadcastProgramMoment,
		activeReactionsSelectedFirst,
		emojiOnlyGraphemes,
		reactionEmojisSelectedFirst
	} from '$lib/entities/broadcast';
	import { UserAvatar } from '$lib/shared/ui/common';
	import MessageRowBubble from './chat-parts/MessageRowBubble.svelte';
	import MessageRowContextMenu from './chat-parts/MessageRowContextMenu.svelte';
	import MessageRowHeader from './chat-parts/MessageRowHeader.svelte';
	import MessageRowReactions from './chat-parts/MessageRowReactions.svelte';
	import {
		emojiOnlySizeClass as emojiOnlySizeClassForCount,
		resolveMessageTimingView
	} from './chat-parts/messageRowView';

	type Message = BroadcastChatRowMessage;

	interface Props {
		message: Message;
		kind: string;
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
		pinnedMessageId?: string | null;
		hostUserId?: string | null;
		chatOpen: boolean;
		myMute?: MyChatMute | null;
		isAuthorMuted?: boolean;
		canModerateChat: boolean;
		canSaveClips: boolean;
		clipSaveStatus: Record<string, string>;
		onScrollToMessage: (id: string | null) => void;
		onBookmarkClipId: (link: string) => string | null;
		isOwnSharedClip: (id: string) => boolean;
		onSaveSharedClip: (id: string) => void;
		onReact: (id: string, emoji: string) => void;
		onReply: (message: Message) => void;
		onDelete: (id: string) => void;
		onStartEditMessage?: (message: Message) => void;
		onPin?: (messageId: string | null) => void;
		onPurgeUser?: (userId: string, name: string) => void | Promise<boolean>;
		onMuteUser?: (userId: string, durationMinutes: MuteDurationMinutes, name: string) => void;
		onUnmuteUser?: (userId: string) => void;
		onOpenImage?: (media: { src: string; alt: string; caption: string | null }) => void;
		selectionMode?: boolean;
		selected?: boolean;
		onToggleSelect?: (id: string) => void;
		onSelectMessage?: (id: string) => void;
	}

	let {
		message,
		kind,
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
		pinnedMessageId = null,
		hostUserId = null,
		chatOpen,
		myMute = null,
		isAuthorMuted = false,
		canModerateChat,
		canSaveClips,
		clipSaveStatus,
		onScrollToMessage,
		onBookmarkClipId,
		isOwnSharedClip,
		onSaveSharedClip,
		onReact,
		onReply,
		onDelete,
		onStartEditMessage,
		onPin,
		onPurgeUser,
		onMuteUser,
		onUnmuteUser,
		onOpenImage,
		selectionMode = false,
		selected = false,
		onToggleSelect,
		onSelectMessage
	}: Props = $props();

	let actionsOpen = $state(false);
	let menuView = $state<'main' | 'react' | 'mute' | 'delete' | 'confirmPurge'>('main');
	let menuX = $state(0);
	let menuY = $state(0);
	const isPinned = $derived(pinnedMessageId === message.id);
	const timing = $derived(resolveMessageTimingView(message, kind, startedAt, replaySegments));
	const sentTimeLabel = $derived(timing.sentTimeLabel);
	const sentTimeFullLabel = $derived(timing.sentTimeFullLabel);
	const recordedTimeTitle = $derived(timing.recordedTimeTitle);
	const programTimeLabel = $derived(timing.programTimeLabel);
	const chapterTimeLabel = $derived(timing.chapterTimeLabel);
	const readOnly = $derived(isBroadcastChatReadOnly(kind));
	const ownMessage = $derived(
		Boolean(chatOpen && !readOnly && currentUserId && currentUserId === message.userId)
	);
	const canEditOwn = $derived(ownMessage && !message.sticker && !message.gif);
	const canDeleteOwn = $derived(ownMessage);
	const canInteract = $derived(chatOpen && !readOnly && !myMute);
	const canReact = $derived(canInteract && (!currentUserId || currentUserId !== message.userId));
	const hasToolbar = $derived(canInteract || canModerateChat || canEditOwn);
	const orderedReactionEmojis = $derived(
		reactionEmojisSelectedFirst(reactionEmojis, message.myReaction)
	);
	const quickReactionEmojis = $derived(orderedReactionEmojis.slice(0, 7));
	const activeReactions = $derived(
		activeReactionsSelectedFirst(message.reactions, message.myReaction)
	);
	const canMuteAuthor = $derived(
		Boolean(
			canModerateChat &&
			message.userId &&
			message.userId !== currentUserId &&
			!isProtectedFromMute(message.userId, message.role, hostUserId)
		)
	);

	const lifetime = $derived(message.subscription === 'lifetime');
	const subscribed = $derived(lifetime || message.subscription === 'active');
	const link = $derived(message.linkUrl ?? linkFromText(message.body));
	const bodyText = $derived(
		message.sticker || message.gif ? message.body.trim() : displayBody(message.body)
	);
	const emojiOnlyParts = $derived(
		message.sticker || message.gif ? null : emojiOnlyGraphemes(message.body)
	);
	const isBubbleless = $derived(Boolean(message.sticker || message.gif || emojiOnlyParts));
	const emojiOnlySizeClass = $derived(emojiOnlySizeClassForCount(emojiOnlyParts?.length ?? 0));
	const taggedImages = $derived(
		images.filter((image) => (message.taggedIllustrationIds ?? []).includes(image.id))
	);
	const taggedMoments = $derived(
		moments.filter((moment) => (message.taggedMomentKeys ?? []).includes(moment.key))
	);
	const taggedSpoiler = $derived(
		Boolean(
			timingIllustrations &&
			message.userId !== currentUserId &&
			taggedImages.some((image) => !isRevealed(image))
		)
	);
	const bodySegments = $derived(splitMentions(bodyText ?? '', mentionPattern));

	function openContextMenu(clientX: number, clientY: number) {
		if (typeof window === 'undefined') return;
		menuX = Math.max(8, Math.min(clientX, window.innerWidth - 280));
		menuY = Math.max(8, Math.min(clientY, window.innerHeight - 430));
		menuView = 'main';
		actionsOpen = true;
	}

	function handleContextMenu(event: MouseEvent) {
		if (readOnly) return;
		event.preventDefault();
		openContextMenu(event.clientX, event.clientY);
	}

	function handleMessageClick(event: MouseEvent) {
		if (!selectionMode || readOnly) return;
		const target = event.target as Element | null;
		const interactive = target?.closest('button,a,input,textarea,select,label,[role="button"]');
		if (interactive && interactive !== event.currentTarget) return;
		onToggleSelect?.(message.id);
	}

	function handleMoreClick(event: MouseEvent) {
		event.stopPropagation();
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		openContextMenu(rect.left, rect.bottom + 4);
	}

	$effect(() => {
		if (!readOnly) return;
		actionsOpen = false;
		menuView = 'main';
	});
</script>

<!--
	Pointer-only selection shortcut. Keyboard/AT users toggle the real checkbox
	button inside the row; a button role here would nest that button inside
	another interactive element (axe: nested-interactive).
-->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	id={'broadcast-message-' + message.id}
	data-message-id={message.id}
	role="article"
	oncontextmenu={handleContextMenu}
	onclick={handleMessageClick}
	in:fly={{ y: 8, duration: 180 }}
	data-context-open={actionsOpen ? 'true' : undefined}
	class="chat-message-row group relative isolate flex w-full min-w-0 items-start gap-2 {selectionMode
		? 'cursor-pointer'
		: ''}"
>
	{#if selected || actionsOpen}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute -inset-x-2 -inset-y-1.5 -z-10 rounded-xl bg-primary/10 {actionsOpen
				? 'ring-1 ring-primary/30'
				: ''}"
		></span>
	{/if}
	{#if selectionMode}
		<button
			type="button"
			class="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition {selected
				? 'border-primary bg-primary text-primary-foreground'
				: 'border-border bg-background/60 text-transparent'}"
			aria-label={selected ? 'Снять выбор с сообщения' : 'Выбрать сообщение'}
			aria-pressed={selected}
			onclick={() => onToggleSelect?.(message.id)}
		>
			<Check class="h-3 w-3" />
		</button>
	{/if}
	<div class="relative shrink-0 pt-0.5">
		<UserAvatar
			src={message.avatar}
			name={message.name}
			premium={subscribed}
			size={32}
			decorative
			badgeRingClass="ring-card"
		/>
	</div>
	<div class="flex min-w-0 flex-1 flex-col items-start">
		<MessageRowHeader
			{message}
			{canModerateChat}
			{isAuthorMuted}
			{sentTimeLabel}
			{sentTimeFullLabel}
			{recordedTimeTitle}
		/>
		<div class="mt-0.5 flex max-w-full min-w-0 items-center gap-1">
			<MessageRowBubble
				{message}
				highlighted={highlightedMessageId === message.id}
				{isBubbleless}
				{lifetime}
				{subscribed}
				{bodyText}
				{bodySegments}
				{emojiOnlyParts}
				{emojiOnlySizeClass}
				{taggedImages}
				{taggedMoments}
				{taggedSpoiler}
				{link}
				{onScrollToMessage}
				{onBookmarkClipId}
				{isOwnSharedClip}
				{onSaveSharedClip}
				{canSaveClips}
				{clipSaveStatus}
				{onOpenImage}
			/>
			{#if hasToolbar}
				<button
					type="button"
					class="chat-touch-actions-trigger inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition {actionsOpen
						? 'bg-muted text-foreground opacity-100'
						: 'text-muted-foreground opacity-65 hover:bg-muted hover:text-foreground focus-visible:opacity-100'}"
					onclick={handleMoreClick}
					aria-label={strings.broadcasts.messageActionsAria}
					aria-expanded={actionsOpen}
				>
					<MoreHorizontal class="h-3.5 w-3.5" />
				</button>
			{/if}
		</div>
		<MessageRowReactions
			{activeReactions}
			myReaction={message.myReaction}
			{canReact}
			onReact={(emoji) => onReact(message.id, emoji)}
		/>
	</div>
</div>

<MessageRowContextMenu
	bind:open={actionsOpen}
	bind:view={menuView}
	bind:x={menuX}
	bind:y={menuY}
	{message}
	{isPinned}
	{canReact}
	{canInteract}
	{canEditOwn}
	{canDeleteOwn}
	{canModerateChat}
	{canMuteAuthor}
	{isAuthorMuted}
	{readOnly}
	{reactionEmojis}
	{quickReactionEmojis}
	{orderedReactionEmojis}
	{sentTimeFullLabel}
	{programTimeLabel}
	{chapterTimeLabel}
	{onReact}
	{onReply}
	{onDelete}
	{onStartEditMessage}
	{onPin}
	{onPurgeUser}
	{onMuteUser}
	{onUnmuteUser}
	{onSelectMessage}
/>

<style>
	.chat-message-row {
		align-self: flex-start;
		flex: 0 0 auto;
		height: auto;
		min-height: 0;
	}
	@media (hover: hover) and (pointer: fine) {
		.chat-touch-actions-trigger {
			display: none;
		}
	}
</style>
