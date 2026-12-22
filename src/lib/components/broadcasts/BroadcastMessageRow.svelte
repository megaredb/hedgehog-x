<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { fly } from 'svelte/transition';
	import {
		Bookmark as BookmarkIcon,
		Clock,
		Link as LinkIcon,
		MoreHorizontal,
		Pin,
		PinOff,
		Reply,
		ShieldBan,
		Trash2,
		X,
		ZoomIn
	} from '@lucide/svelte';
	import {
		isProtectedFromMute,
		type MuteDurationMinutes,
		type MyBroadcastMute
	} from '$lib/broadcasts/domain';
	import { strings } from '$lib/constants/strings';
	import {
		type BroadcastChatRowMessage,
		displayBody,
		linkFromText,
		linkLabel,
		reactionOptions,
		resolveChatMessageTiming,
		splitMentions,
		type ChatMessageTimingSegment
	} from '$lib/broadcasts/chat-view';
	import { formatDuration } from '$lib/utils/time';
	import type { BroadcastIllustration } from '$lib/broadcasts/illustrations';

	type Message = BroadcastChatRowMessage;

	interface Props {
		message: Message;
		kind: string;
		currentUserId: string | null;
		mentionPattern: RegExp | null;
		images: BroadcastIllustration[];
		timingIllustrations: boolean;
		isRevealed: (image: BroadcastIllustration) => boolean;
		startedAt?: Date | string | null;
		replaySegments?: readonly ChatMessageTimingSegment[] | null;
		highlightedMessageId: string | null;
		pinnedMessageId?: string | null;
		hostUserId?: string | null;
		chatOpen: boolean;
		myMute?: MyBroadcastMute | null;
		isAuthorMuted?: boolean;
		canManage: boolean;
		canSaveClips: boolean;
		clipSaveStatus: Record<string, string>;
		onScrollToMessage: (id: string | null) => void;
		onBookmarkClipId: (link: string) => string | null;
		isOwnSharedClip: (id: string) => boolean;
		onSaveSharedClip: (id: string) => void;
		onReact: (id: string, emoji: string) => void;
		onReply: (message: Message) => void;
		onDelete: (id: string) => void;
		onPin?: (messageId: string | null) => void;
		onPurgeUser?: (userId: string, name: string) => void;
		onMuteUser?: (userId: string, durationMinutes: MuteDurationMinutes, name: string) => void;
		onUnmuteUser?: (userId: string) => void;
		onOpenImage?: (media: { src: string; alt: string; caption: string | null }) => void;
	}

	let {
		message,
		kind,
		currentUserId,
		mentionPattern,
		images,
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
		canManage,
		canSaveClips,
		clipSaveStatus,
		onScrollToMessage,
		onBookmarkClipId,
		isOwnSharedClip,
		onSaveSharedClip,
		onReact,
		onReply,
		onDelete,
		onPin,
		onPurgeUser,
		onMuteUser,
		onUnmuteUser,
		onOpenImage
	}: Props = $props();

	let modMenuOpen = $state(false);
	let actionsOpen = $state(false);
	const isPinned = $derived(pinnedMessageId === message.id);
	const recordedTiming = $derived(
		kind === 'published' ? resolveChatMessageTiming(message, startedAt, replaySegments) : null
	);
	const recordedTimeLabel = $derived(
		recordedTiming ? formatDuration(recordedTiming.programSeconds) : null
	);
	const recordedTimeTitle = $derived.by(() => {
		if (!recordedTiming) return undefined;
		if (recordedTiming.itemTitle && recordedTiming.audioSeconds !== null) {
			return strings.broadcasts.chatMessageAudioPosition(
				recordedTiming.itemTitle,
				formatDuration(recordedTiming.audioSeconds)
			);
		}
		return recordedTimeLabel
			? strings.broadcasts.chatMessageProgramTimeTitle(recordedTimeLabel)
			: undefined;
	});
	const canInteract = $derived(chatOpen && kind !== 'published' && !myMute);
	const canReact = $derived(canInteract && (!currentUserId || currentUserId !== message.userId));
	const hasToolbar = $derived(canInteract || canManage);
	const activeReactions = $derived(
		Object.entries(message.reactions ?? {})
			.filter(([, count]) => count > 0)
			.sort((a, b) => b[1] - a[1])
	);
	const canMuteAuthor = $derived(
		Boolean(
			canManage &&
			message.userId &&
			message.userId !== currentUserId &&
			!isProtectedFromMute(message.userId, message.role, hostUserId)
		)
	);

	const lifetime = $derived(message.subscription === 'lifetime');
	const subscribed = $derived(lifetime || message.subscription === 'active');
	const link = $derived(message.linkUrl ?? linkFromText(message.body));
	const bodyText = $derived(displayBody(message.body));
	const taggedImages = $derived(
		images.filter((image) => (message.taggedIllustrationIds ?? []).includes(image.id))
	);
	const taggedSpoiler = $derived(
		Boolean(
			timingIllustrations &&
			message.userId !== currentUserId &&
			taggedImages.some((image) => !isRevealed(image))
		)
	);
	const bodySegments = $derived(splitMentions(bodyText ?? '', mentionPattern));
</script>

<div
	id={'broadcast-message-' + message.id}
	data-message-id={message.id}
	in:fly={{ y: 8, duration: 180 }}
	class="chat-message-row group relative flex w-full min-w-0 items-start gap-2"
>
	<div class="relative shrink-0 pt-0.5">
		<div
			class="rounded-full p-0.5 {lifetime
				? 'bg-amber-400/20 ring-2 ring-amber-400'
				: subscribed
					? 'bg-emerald-400/15 ring-2 ring-emerald-400'
					: 'ring-1 ring-border'}"
		>
			{#if message.avatar}<img
					src={message.avatar}
					alt=""
					class="h-7 w-7 rounded-full object-cover"
					loading="lazy"
				/>{:else}<div
					class="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary"
				>
					{message.name.charAt(0).toUpperCase()}
				</div>{/if}
		</div>
		{#if subscribed}<span
				class="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ring-2 ring-card {lifetime
					? 'bg-amber-400 text-amber-950'
					: 'bg-emerald-500 text-white'}"
				title={lifetime ? strings.broadcasts.lifetimeSubTitle : strings.broadcasts.activeSubTitle}
				>{lifetime ? '∞' : '♛'}</span
			>{/if}
	</div>
	<div class="flex min-w-0 flex-1 flex-col items-start">
		<div class="flex min-h-6 w-full min-w-0 flex-nowrap items-center">
			<div class="flex min-w-0 items-center gap-1.5">
				<span class="truncate text-[11px] font-semibold">{message.name}</span>
				{#if message.role === 'admin'}
					<span
						class="shrink-0 rounded-full border border-violet-500/20 bg-violet-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-violet-700 dark:text-violet-300"
						>{strings.broadcasts.adminBadge}</span
					>
				{:else if message.role === 'author'}
					<span
						class="shrink-0 rounded-full border border-sky-500/20 bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-sky-700 dark:text-sky-300"
						>{strings.broadcasts.authorBadge}</span
					>
				{/if}
				{#if canManage && isAuthorMuted}
					<span
						class="shrink-0 rounded-full border border-amber-500/25 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:text-amber-300"
						>{strings.broadcasts.mutedBadge}</span
					>
				{/if}
			</div>
			{#if hasToolbar}
				<div
					class="chat-action-bar rounded-full border-border/60 bg-card/95 shadow-sm backdrop-blur-md transition-opacity"
					class:is-open={actionsOpen || modMenuOpen}
				>
					{#if canReact}
						{#each reactionOptions(message) as emoji (emoji)}
							<button
								type="button"
								class="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-0.5 text-[11px] leading-none transition {message.myReaction ===
								emoji
									? 'bg-primary/20 text-primary'
									: 'hover:bg-muted'}"
								onclick={() => {
									actionsOpen = false;
									onReact(message.id, emoji);
								}}
								aria-label={strings.broadcasts.reactionAria(emoji)}
								aria-pressed={message.myReaction === emoji}
							>
								{emoji}
							</button>
						{/each}
					{/if}
					{#if canInteract}
						<button
							type="button"
							class="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
							onclick={() => {
								actionsOpen = false;
								onReply(message);
							}}
							title={strings.broadcasts.replyBtn}
							aria-label={strings.broadcasts.replyBtn}
						>
							<Reply class="h-3 w-3" />
						</button>
					{/if}
					{#if canManage}
						{#if onPin}
							<button
								type="button"
								class="inline-flex h-5 w-5 items-center justify-center rounded-full transition {isPinned
									? 'bg-primary/15 text-primary'
									: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
								onclick={() => {
									actionsOpen = false;
									onPin(isPinned ? null : message.id);
								}}
								title={isPinned ? strings.broadcasts.unpinAria : strings.broadcasts.pinMessageTitle}
								aria-label={isPinned
									? strings.broadcasts.unpinAria
									: strings.broadcasts.pinMessageTitle}
							>
								{#if isPinned}<PinOff class="h-3 w-3" />{:else}<Pin class="h-3 w-3" />{/if}
							</button>
						{/if}
						{#if canMuteAuthor}
							<button
								type="button"
								class="inline-flex h-5 w-5 items-center justify-center rounded-full transition {modMenuOpen
									? 'bg-amber-500/15 text-amber-500'
									: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
								onclick={() => (modMenuOpen = !modMenuOpen)}
								title={strings.broadcasts.moderatorActionsTitle}
								aria-label={strings.broadcasts.moderatorActionsTitle}
								aria-expanded={modMenuOpen}
							>
								<ShieldBan class="h-3 w-3" />
							</button>
						{/if}
						<button
							type="button"
							class="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
							onclick={() => {
								actionsOpen = false;
								onDelete(message.id);
							}}
							title={strings.broadcasts.deleteMessageTitle}
							aria-label={strings.broadcasts.deleteMessageTitle}
						>
							<X class="h-3 w-3" />
						</button>
					{/if}
				</div>
			{/if}
			{#if kind === 'published' && recordedTimeLabel !== null}<span
					class="ml-auto shrink-0 pl-1.5 font-mono text-[9px] text-muted-foreground"
					title={recordedTimeTitle}>{recordedTimeLabel}</span
				>{/if}
		</div>
		<div class="mt-0.5 flex max-w-full min-w-0 items-center gap-1">
			<div
				class="chat-message-bubble w-fit max-w-full min-w-0 rounded-2xl rounded-tl-sm border px-2.5 py-1.5 transition-colors duration-500 {lifetime
					? 'border-amber-400/25 bg-amber-500/10'
					: subscribed
						? 'border-emerald-400/20 bg-emerald-500/8'
						: 'border-border/50 bg-muted/50'}"
				style={highlightedMessageId === message.id
					? 'background-color: color-mix(in oklch, var(--color-primary) 16%, transparent);'
					: ''}
			>
				{#if message.replyToId}
					<button
						type="button"
						class="reply-preview mb-1.5 w-full rounded-lg border-l-2 border-primary/60 bg-background/30 px-2 py-1 text-left transition hover:bg-muted/40"
						onclick={() => onScrollToMessage(message.replyToId ?? null)}
					>
						<p class="text-[9px] font-semibold text-primary">
							{message.replyToName ?? strings.broadcasts.messageFallback}
						</p>
						<p class="reply-preview-body text-[9px] whitespace-pre-wrap text-muted-foreground">
							{message.replyToBody ?? ''}
						</p>
					</button>
				{/if}
				{#if bodyText}<p
						class="text-xs leading-relaxed [overflow-wrap:anywhere] break-words whitespace-pre-wrap"
					>
						{#each bodySegments as segment, index (index)}{#if segment.mention}<span
									class="font-semibold text-sky-400">{segment.text}</span
								>{:else}{segment.text}{/if}{/each}
					</p>{/if}
				{#if taggedImages.length}
					<div
						class="{bodyText || message.replyToId ? 'mt-1.5' : ''} {taggedImages.length === 1
							? 'flex'
							: 'grid max-w-[min(100%,300px)] grid-cols-2 gap-1.5'}"
					>
						{#each taggedImages as tagged (tagged.key || tagged.id)}
							<button
								type="button"
								disabled={taggedSpoiler}
								onclick={() => {
									if (!taggedSpoiler) {
										onOpenImage?.({
											src: tagged.imageUrl,
											alt: tagged.caption ?? strings.broadcasts.illustrationFallback,
											caption: tagged.caption
										});
									}
								}}
								aria-label={taggedSpoiler
									? strings.broadcasts.spoilerHiddenTitle
									: strings.broadcasts.zoomIllustrationTitle(
											tagged.caption ?? strings.broadcasts.illustrationFallback.toLowerCase()
										)}
								class={taggedImages.length === 1
									? 'group relative block max-w-full overflow-hidden rounded-xl border border-border/40 bg-background/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default'
									: 'group relative block max-w-full overflow-hidden rounded-lg border border-border/40 bg-background/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default'}
							>
								<img
									src={tagged.imageUrl}
									alt={tagged.caption ?? strings.broadcasts.illustrationFallback}
									class="{taggedImages.length === 1
										? 'block max-h-60 min-h-24 w-auto max-w-[min(100%,260px)] min-w-32 object-cover transition group-hover:scale-[1.02]'
										: 'block h-28 w-32 max-w-full object-cover transition group-hover:scale-105 sm:h-32 sm:w-36'} {taggedSpoiler
										? 'scale-110 blur-md select-none'
										: ''}"
									loading="lazy"
								/>
								{#if !taggedSpoiler}
									<span
										class="pointer-events-none absolute right-1.5 bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white opacity-80 transition group-hover:opacity-100"
									>
										<ZoomIn class="h-3.5 w-3.5" />
									</span>
								{:else}
									<span
										class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30 text-[10px] font-bold tracking-wider text-white uppercase"
									>
										{strings.broadcasts.spoilersLabel.slice(0, -1)}
									</span>
								{/if}
							</button>
						{/each}
					</div>
				{/if}
				{#if link}
					{@const label = linkLabel(link)}
					{@const clipId = onBookmarkClipId(link)}
					<div
						class="mt-1.5 flex w-full flex-col gap-2 overflow-hidden rounded-xl border border-border/50 bg-background/60 p-2 text-left"
					>
						{#if message.linkImage}
							<div class="group relative overflow-hidden rounded-lg">
								<button
									type="button"
									onclick={() =>
										onOpenImage?.({
											src: message.linkImage!,
											alt: message.linkTitle ?? label.host,
											caption: message.linkTitle ?? link
										})}
									class="block w-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									aria-label={strings.broadcasts.zoomImageByLinkAria}
								>
									<img
										src={message.linkImage}
										alt={message.linkTitle ?? ''}
										class="max-h-48 w-full rounded-lg object-cover transition group-hover:brightness-95"
										loading="lazy"
									/>
									<span
										class="pointer-events-none absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[9px] font-medium text-white opacity-85 transition group-hover:opacity-100"
									>
										<ZoomIn class="h-2.5 w-2.5" />
										{strings.broadcasts.zoomInLabel}
									</span>
								</button>
							</div>
						{/if}
						<a
							href={link}
							target="_blank"
							rel="noopener noreferrer"
							class="flex w-full items-center gap-2 rounded-lg p-0.5 transition hover:bg-muted/60"
						>
							<span
								class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
								><LinkIcon class="h-4 w-4" /></span
							>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-[10px] font-semibold"
									>{message.linkTitle ?? label.host}</span
								>
								<span class="line-clamp-2 text-[9px] text-muted-foreground"
									>{message.linkDescription ?? label.host + label.path}</span
								>
							</span>
						</a>
					</div>
					{#if clipId}
						<div
							class="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/40 bg-background/40 px-2 py-1.5"
						>
							<span class="inline-flex items-center gap-1 text-[9px] text-muted-foreground">
								<BookmarkIcon class="h-3 w-3" />
								{strings.broadcasts.bookmarkTag}
							</span>
							{#if isOwnSharedClip(clipId)}
								<span class="text-[9px] text-muted-foreground"
									>{strings.broadcasts.yourBookmarkLabel}</span
								>
							{:else if canSaveClips}
								<button
									type="button"
									class="rounded-md bg-primary/10 px-2 py-1 text-[9px] font-semibold text-primary transition hover:bg-primary/20 disabled:opacity-50"
									onclick={() => onSaveSharedClip(clipId)}
									disabled={Boolean(clipSaveStatus[clipId])}
								>
									{clipSaveStatus[clipId] ?? strings.broadcasts.addToBookmarksBtn}
								</button>
							{:else}
								<span class="text-[9px] text-muted-foreground"
									>{strings.broadcasts.availableBySubLabel}</span
								>
							{/if}
						</div>
					{/if}
				{/if}
			</div>
			{#if hasToolbar}
				<button
					type="button"
					class="chat-touch-actions-trigger inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition {actionsOpen ||
					modMenuOpen
						? 'bg-muted text-foreground opacity-100'
						: 'text-muted-foreground opacity-65 hover:bg-muted hover:text-foreground focus-visible:opacity-100'}"
					onclick={() => {
						actionsOpen = !actionsOpen;
						if (!actionsOpen) modMenuOpen = false;
					}}
					aria-label={strings.broadcasts.messageActionsAria}
					aria-expanded={actionsOpen || modMenuOpen}
				>
					<MoreHorizontal class="h-3.5 w-3.5" />
				</button>
			{/if}
		</div>
		{#if activeReactions.length > 0}
			<div class="mt-1 flex flex-wrap items-center gap-1">
				{#each activeReactions as [emoji, count] (emoji)}
					{#if canReact}
						<button
							type="button"
							class="rounded-full border px-1.5 py-0.5 text-[10px] leading-none transition {message.myReaction ===
							emoji
								? 'border-primary/40 bg-primary/15 text-primary'
								: 'border-border/40 bg-background/70 text-muted-foreground hover:bg-muted hover:text-foreground'}"
							onclick={() => onReact(message.id, emoji)}
							aria-label={strings.broadcasts.reactionAria(emoji)}
							aria-pressed={message.myReaction === emoji}
						>
							{emoji} <span class="text-[9px]">{count}</span>
						</button>
					{:else}
						<span
							class="rounded-full border px-1.5 py-0.5 text-[10px] leading-none {message.myReaction ===
							emoji
								? 'border-primary/40 bg-primary/15 text-primary'
								: 'border-border/40 bg-background/70 text-muted-foreground'}"
						>
							{emoji} <span class="text-[9px]">{count}</span>
						</span>
					{/if}
				{/each}
			</div>
		{/if}
		{#if canManage && modMenuOpen && canMuteAuthor && message.userId}
			{@const targetId = message.userId}
			<div
				class="mt-1.5 flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-background/85 p-1.5 text-[10px]"
			>
				{#if isAuthorMuted && onUnmuteUser}
					<button
						type="button"
						class="rounded-md bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-700 transition hover:bg-emerald-500/25 dark:text-emerald-300"
						onclick={() => {
							modMenuOpen = false;
							actionsOpen = false;
							onUnmuteUser(targetId);
						}}
					>
						{strings.broadcasts.unmuteBtn}
					</button>
				{/if}
				<span class="mr-1 inline-flex items-center gap-1 font-semibold text-muted-foreground">
					<Clock class="h-2.5 w-2.5" />
					{strings.broadcasts.mutePrefix}
				</span>
				<button
					type="button"
					class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300"
					onclick={() => {
						modMenuOpen = false;
						actionsOpen = false;
						onMuteUser?.(targetId, 5, message.name);
					}}
				>
					{strings.broadcasts.mute5Min}
				</button>
				<button
					type="button"
					class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300"
					onclick={() => {
						modMenuOpen = false;
						actionsOpen = false;
						onMuteUser?.(targetId, 15, message.name);
					}}
				>
					{strings.broadcasts.mute15Min}
				</button>
				<button
					type="button"
					class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300"
					onclick={() => {
						modMenuOpen = false;
						actionsOpen = false;
						onMuteUser?.(targetId, null, message.name);
					}}
				>
					{strings.broadcasts.muteUntilEnd}
				</button>
				{#if onPurgeUser}
					<button
						type="button"
						class="ml-auto inline-flex items-center gap-1 rounded-md bg-destructive/10 px-2 py-0.5 font-semibold text-destructive transition hover:bg-destructive/20"
						onclick={() => {
							modMenuOpen = false;
							actionsOpen = false;
							onPurgeUser(targetId, message.name);
						}}
					>
						<Trash2 class="h-2.5 w-2.5" />
						{strings.broadcasts.purgeUserConfirm}
					</button>
				{/if}
			</div>
		{/if}
	</div>
</div>

<style>
	.chat-message-row {
		align-self: flex-start;
		flex: 0 0 auto;
		height: auto;
		min-height: 0;
	}
	.chat-message-bubble {
		align-self: flex-start;
		height: auto;
		min-height: 0;
	}
	.chat-action-bar {
		position: absolute;
		top: 0;
		right: 0;
		z-index: 20;
		display: inline-flex;
		align-items: center;
		gap: 0.125rem;
		padding: 0.125rem 0.25rem;
		border-style: solid;
		border-width: 1px;
		opacity: 0;
		pointer-events: none;
	}
	.chat-message-row:hover .chat-action-bar,
	.chat-message-row:has(:focus-visible) .chat-action-bar,
	.chat-action-bar.is-open {
		opacity: 1;
		pointer-events: auto;
	}
	@media (hover: hover) and (pointer: fine) {
		.chat-touch-actions-trigger {
			display: none;
		}
	}
	.reply-preview {
		max-height: 3.5rem;
		overflow: hidden;
	}
	.reply-preview-body {
		display: block;
		height: 1.05rem;
		overflow: hidden;
		line-height: 1.05rem;
	}
</style>
