<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { tick } from 'svelte';
	import { fly } from 'svelte/transition';
	import {
		Bookmark as BookmarkIcon,
		Check,
		ChevronDown,
		ChevronLeft,
		Clock,
		Copy,
		Pencil,
		Link as LinkIcon,
		MoreHorizontal,
		Pin,
		PinOff,
		Reply,
		ShieldBan,
		Trash2,
		ZoomIn
	} from '@lucide/svelte';
	import {
		MAX_CHAT_LENGTH,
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
		chatMessageProgramSeconds,
		resolveChatMessageTiming,
		splitMentions,
		type ChatMessageTimingSegment
	} from '$lib/broadcasts/chat-view';
	import { formatDuration, formatLocalDateTime } from '$lib/utils/time';
	import type { BroadcastIllustration } from '$lib/broadcasts/illustrations';
	import type { BroadcastProgramMoment } from '$lib/broadcasts/moments';
	import BroadcastStickerMedia from './BroadcastStickerMedia.svelte';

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
		onEditMessage: (id: string, body: string) => Promise<boolean>;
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
		onEditMessage,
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
	let menuEl = $state<HTMLDivElement | null>(null);
	let editOpen = $state(false);
	let editText = $state('');
	let editError = $state('');
	let editSaving = $state(false);
	let editInputEl = $state<HTMLTextAreaElement | null>(null);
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
	const sentTimeLabel = $derived.by(() => {
		const date =
			message.createdAt instanceof Date ? message.createdAt : new Date(message.createdAt);
		if (Number.isNaN(date.getTime())) return '';
		return new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(date);
	});
	const sentTimeFullLabel = $derived(formatLocalDateTime(message.createdAt));
	const programTimingSeconds = $derived(
		recordedTiming?.programSeconds ?? chatMessageProgramSeconds(message, startedAt)
	);
	const chapterTimingSeconds = $derived(
		recordedTiming?.audioSeconds ?? (kind !== 'published' ? message.offsetSeconds : null)
	);
	const programTimeLabel = $derived(
		programTimingSeconds === null ? null : formatDuration(programTimingSeconds)
	);
	const chapterTimeLabel = $derived(
		chapterTimingSeconds === null ? null : formatDuration(chapterTimingSeconds)
	);
	const ownMessage = $derived(
		Boolean(chatOpen && kind !== 'published' && currentUserId && currentUserId === message.userId)
	);
	const canEditOwn = $derived(ownMessage && !message.sticker && !message.gif);
	const canDeleteOwn = $derived(ownMessage);
	const canInteract = $derived(chatOpen && kind !== 'published' && !myMute);
	const canReact = $derived(canInteract && (!currentUserId || currentUserId !== message.userId));
	const hasToolbar = $derived(canInteract || canManage || canEditOwn);
	const quickReactionEmojis = $derived(reactionEmojis.slice(0, 7));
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
	const bodyText = $derived(
		message.sticker || message.gif ? message.body.trim() : displayBody(message.body)
	);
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

	function illustrationCaption(image: BroadcastIllustration): string {
		return [
			image.caption,
			[image.volumeTitle ? `Том «${image.volumeTitle}»` : '', image.itemTitle]
				.filter(Boolean)
				.join(' · '),
			`${formatDuration(image.programTimeSeconds)} в эфире · ${formatDuration(image.showAtSeconds)} в главе`
		]
			.filter(Boolean)
			.join(' · ');
	}

	function bodyPortal(node: HTMLElement) {
		if (typeof document === 'undefined') return;
		document.body.appendChild(node);
		return {
			destroy() {
				node.remove();
			}
		};
	}

	function openContextMenu(clientX: number, clientY: number) {
		if (typeof window === 'undefined') return;
		menuX = Math.max(8, Math.min(clientX, window.innerWidth - 280));
		menuY = Math.max(8, Math.min(clientY, window.innerHeight - 430));
		menuView = 'main';
		actionsOpen = true;
	}

	function handleContextMenu(event: MouseEvent) {
		event.preventDefault();
		openContextMenu(event.clientX, event.clientY);
	}

	function handleMessageClick(event: MouseEvent) {
		if (!selectionMode) return;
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

	function startEdit() {
		actionsOpen = false;
		editError = '';
		editText = message.body;
		editOpen = true;
		void tick().then(() => editInputEl?.focus());
	}

	async function saveEdit() {
		if (editSaving) return;
		const next = editText.trim();
		if (!next) {
			editError = 'Введите сообщение';
			return;
		}
		editSaving = true;
		editError = '';
		try {
			const ok = await onEditMessage(message.id, next);
			if (ok) {
				editOpen = false;
			} else {
				editError = 'Не удалось изменить сообщение';
			}
		} finally {
			editSaving = false;
		}
	}

	async function copyMessage() {
		actionsOpen = false;
		try {
			if (navigator.clipboard) await navigator.clipboard.writeText(message.body);
		} catch {
			// Clipboard is best-effort.
		}
	}

	$effect(() => {
		if (!actionsOpen || !menuEl || typeof window === 'undefined') return;
		const rect = menuEl.getBoundingClientRect();
		if (rect.right > window.innerWidth - 8) {
			menuX = Math.max(8, window.innerWidth - rect.width - 8);
		}
		if (rect.bottom > window.innerHeight - 8) {
			menuY = Math.max(8, window.innerHeight - rect.height - 8);
		}
	});

	$effect(() => {
		if (!actionsOpen || typeof window === 'undefined') return;
		const onDown = (event: PointerEvent) => {
			if (menuEl && !menuEl.contains(event.target as Node)) actionsOpen = false;
		};
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') actionsOpen = false;
		};
		window.addEventListener('pointerdown', onDown, true);
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('pointerdown', onDown, true);
			window.removeEventListener('keydown', onKey);
		};
	});
</script>

<div
	id={'broadcast-message-' + message.id}
	data-message-id={message.id}
	role={selectionMode ? 'button' : 'article'}
	aria-pressed={selectionMode ? selected : undefined}
	oncontextmenu={handleContextMenu}
	onclick={handleMessageClick}
	in:fly={{ y: 8, duration: 180 }}
	class="chat-message-row group relative flex w-full min-w-0 items-start gap-2 {selectionMode
		? 'cursor-pointer'
		: ''} {selected ? 'rounded-xl bg-primary/10' : ''}"
>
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
			<span
				class="ml-auto shrink-0 pl-1.5 font-mono text-[9px] text-muted-foreground"
				title={recordedTimeTitle ?? sentTimeFullLabel}
				data-slot="broadcast-message-time"
			>
				{sentTimeLabel}{#if message.editedAt}
					· изменено{/if}
			</span>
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
				{#if editOpen}
					<div class="mt-1 w-full min-w-[min(100%,280px)]">
						<textarea
							bind:this={editInputEl}
							bind:value={editText}
							maxlength={MAX_CHAT_LENGTH}
							rows="2"
							aria-label="Редактировать сообщение"
							class="min-h-16 w-full resize-y rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus-visible:border-primary"
							onkeydown={(event) => {
								if (event.key === 'Escape') {
									editOpen = false;
									editError = '';
								}
								if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
									event.preventDefault();
									void saveEdit();
								}
							}}></textarea>
						<div class="mt-1 flex items-center justify-end gap-1">
							<button
								type="button"
								class="rounded-md px-2 py-1 text-[10px] text-muted-foreground transition hover:bg-muted"
								onclick={() => {
									editOpen = false;
									editError = '';
								}}>Отмена</button
							>
							<button
								type="button"
								disabled={editSaving}
								class="rounded-md bg-primary px-2 py-1 text-[10px] font-semibold text-primary-foreground disabled:opacity-50"
								onclick={() => void saveEdit()}>{editSaving ? 'Сохранение…' : 'Сохранить'}</button
							>
						</div>
						{#if editError}
							<p class="mt-1 text-[10px] text-destructive" role="alert">{editError}</p>
						{/if}
					</div>
				{:else if bodyText}
					<p
						class="text-xs leading-relaxed [overflow-wrap:anywhere] break-words whitespace-pre-wrap"
					>
						{#each bodySegments as segment, index (index)}{#if segment.mention}<span
									class="font-semibold text-sky-400">{segment.text}</span
								>{:else}{segment.text}{/if}{/each}
					</p>
				{/if}
				{#if message.sticker}
					<div class="mt-1.5">
						<BroadcastStickerMedia
							mediaUrl={message.sticker.mediaUrl}
							mediaType={message.sticker.mediaType}
							alt={message.sticker.packTitle ?? 'Стикер'}
						/>
						{#if message.sticker.packTitle}
							<p class="mt-0.5 text-[9px] text-muted-foreground">{message.sticker.packTitle}</p>
						{/if}
					</div>
				{:else if message.gif}
					<video
						src={message.gif.mediaUrl}
						class="mt-1.5 max-h-60 max-w-[220px] rounded-xl"
						autoplay
						loop
						muted
						playsinline
						aria-label={message.gif.title}
					></video>
				{/if}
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
											alt: illustrationCaption(tagged),
											caption: illustrationCaption(tagged)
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
				{#if taggedImages.length > 0}
					<div class="mt-1 flex flex-col gap-0.5">
						{#each taggedImages as tagged (tagged.key || tagged.id)}
							<span class="block truncate text-[9px] text-muted-foreground">
								{#if !taggedSpoiler && tagged.caption}{tagged.caption} ·
								{/if}
								{tagged.volumeTitle ? `Том «${tagged.volumeTitle}» · ` : ''}
								{tagged.itemTitle} · {formatDuration(tagged.programTimeSeconds)} в эфире · {formatDuration(
									tagged.showAtSeconds
								)} в главе
							</span>
						{/each}
					</div>
				{/if}
				{#if taggedMoments.length}
					<div class="mt-1.5 flex flex-col gap-1.5">
						{#each taggedMoments as moment (moment.key)}
							<div
								class="w-fit max-w-full rounded-xl border border-border/50 bg-background/60 px-2.5 py-2"
							>
								<div class="flex items-start gap-1.5">
									<Clock class="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
									<div class="min-w-0">
										<p class="text-[10px] font-semibold">{moment.title}</p>
										<span class="block text-[9px] leading-snug text-muted-foreground">
											{moment.volumeTitle ? `Том «${moment.volumeTitle}» · ` : ''}{moment.itemTitle}
										</span>
										<span class="block text-[9px] leading-snug text-muted-foreground tabular-nums">
											{formatDuration(moment.programTimeSeconds)} в эфире · {formatDuration(
												moment.showAtSeconds
											)} в главе
										</span>
									</div>
								</div>
							</div>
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
	</div>
</div>

{#if actionsOpen}
	<div
		use:bodyPortal
		bind:this={menuEl}
		role="menu"
		data-menu-view={menuView}
		aria-label={strings.broadcasts.messageActionsAria}
		class="fixed z-[200] max-h-[min(75vh,28rem)] w-64 overflow-y-auto rounded-xl border border-border/70 bg-popover p-1 text-popover-foreground shadow-2xl"
		style="left: {menuX}px; top: {menuY}px"
	>
		{#if menuView === 'react'}
			<div
				class="flex items-center justify-between px-2 pt-1 pb-1.5 text-[10px] font-semibold text-muted-foreground"
			>
				<span>Все реакции</span>
				<button
					type="button"
					class="flex h-6 w-6 items-center justify-center rounded-full hover:bg-muted"
					onclick={() => (menuView = 'main')}
					aria-label={strings.broadcasts.chatReactionsBack}
					><ChevronLeft class="h-3.5 w-3.5" /></button
				>
			</div>
			<div class="grid grid-cols-6 gap-1 px-1 pb-1" data-slot="all-reactions">
				{#each reactionEmojis as emoji (emoji)}
					<button
						type="button"
						class="inline-flex h-8 w-8 items-center justify-center rounded-full text-base transition {message.myReaction ===
						emoji
							? 'bg-primary/20 text-primary'
							: 'hover:bg-muted'}"
						onclick={() => {
							actionsOpen = false;
							onReact(message.id, emoji);
						}}
						aria-label={strings.broadcasts.reactionAria(emoji)}
						aria-pressed={message.myReaction === emoji}>{emoji}</button
					>
				{/each}
			</div>
		{:else if menuView === 'mute'}
			{@const targetId = message.userId ?? ''}
			<div class="px-2 pt-1 pb-1.5 text-[10px] font-semibold text-muted-foreground">
				{strings.broadcasts.chatMuteChooseTitle}
			</div>
			{#if isAuthorMuted && onUnmuteUser}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-emerald-700 transition hover:bg-muted dark:text-emerald-300"
					onclick={() => {
						actionsOpen = false;
						onUnmuteUser(targetId);
					}}>{strings.broadcasts.unmuteBtn}</button
				>
			{/if}
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => {
					actionsOpen = false;
					onMuteUser?.(targetId, 5, message.name);
				}}><ShieldBan class="h-3.5 w-3.5" /> {strings.broadcasts.mute5Min}</button
			>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => {
					actionsOpen = false;
					onMuteUser?.(targetId, 15, message.name);
				}}><ShieldBan class="h-3.5 w-3.5" /> {strings.broadcasts.mute15Min}</button
			>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => {
					actionsOpen = false;
					onMuteUser?.(targetId, null, message.name);
				}}><ShieldBan class="h-3.5 w-3.5" /> {strings.broadcasts.muteUntilEndOfBroadcast}</button
			>
			<div class="my-1 border-t border-border/50"></div>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-muted-foreground transition hover:bg-muted"
				onclick={() => (menuView = 'main')}
				><ChevronLeft class="h-3.5 w-3.5" /> {strings.broadcasts.chatBack}</button
			>
		{:else if menuView === 'delete'}
			<div class="px-2 pt-1 pb-1.5 text-[10px] font-semibold text-muted-foreground">
				{strings.broadcasts.chatDeleteChooseTitle}
			</div>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-destructive transition hover:bg-destructive/10"
				onclick={() => {
					actionsOpen = false;
					onDelete(message.id);
				}}><Trash2 class="h-3.5 w-3.5" /> {strings.broadcasts.chatDeleteSelectedOption}</button
			>
			{#if canManage && canMuteAuthor && onPurgeUser}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-destructive transition hover:bg-destructive/10"
					onclick={() => (menuView = 'confirmPurge')}
					><Trash2 class="h-3.5 w-3.5" /> {strings.broadcasts.chatDeleteAllOption}</button
				>
			{/if}
			<div class="my-1 border-t border-border/50"></div>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-muted-foreground transition hover:bg-muted"
				onclick={() => (menuView = 'main')}
				><ChevronLeft class="h-3.5 w-3.5" /> {strings.broadcasts.chatBack}</button
			>
		{:else if menuView === 'confirmPurge'}
			<div class="px-2 pt-1 pb-2">
				<p class="text-xs font-semibold">{strings.broadcasts.chatDeleteAllConfirmTitle}</p>
				<p class="mt-1 text-[11px] leading-snug text-muted-foreground">
					{strings.broadcasts.chatDeleteAllConfirmBody(message.name)}
				</p>
			</div>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-destructive transition hover:bg-destructive/10"
				onclick={async () => {
					await onPurgeUser?.(message.userId ?? '', message.name);
					actionsOpen = false;
				}}><Trash2 class="h-3.5 w-3.5" /> {strings.broadcasts.purgeUserConfirm}</button
			>
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => (menuView = 'delete')}
				><ChevronLeft class="h-3.5 w-3.5" /> {strings.broadcasts.chatCancel}</button
			>
		{:else}
			{#if canReact}
				<div
					class="mb-1 flex items-center justify-between gap-0.5 border-b border-border/50 px-0.5 pt-0.5 pb-1.5"
					data-slot="quick-reactions"
				>
					{#each quickReactionEmojis as emoji (emoji)}
						<button
							type="button"
							class="inline-flex h-7 min-w-7 items-center justify-center rounded-full text-base transition {message.myReaction ===
							emoji
								? 'bg-primary/20 text-primary'
								: 'hover:bg-muted'}"
							onclick={() => {
								actionsOpen = false;
								onReact(message.id, emoji);
							}}
							aria-label={strings.broadcasts.reactionAria(emoji)}
							aria-pressed={message.myReaction === emoji}>{emoji}</button
						>
					{/each}
					{#if reactionEmojis.length > quickReactionEmojis.length}
						<button
							type="button"
							class="inline-flex h-7 w-6 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
							onclick={() => (menuView = 'react')}
							aria-label={strings.broadcasts.chatReactionsMore}
							><ChevronDown class="h-4 w-4" /></button
						>
					{/if}
				</div>
			{/if}
			{#if canInteract}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={() => {
						actionsOpen = false;
						onReply(message);
					}}><Reply class="h-3.5 w-3.5" /> {strings.broadcasts.replyBtn}</button
				>
			{/if}
			<button
				type="button"
				role="menuitem"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
				onclick={() => void copyMessage()}><Copy class="h-3.5 w-3.5" /> Копировать текст</button
			>
			{#if canEditOwn}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={startEdit}><Pencil class="h-3.5 w-3.5" /> Редактировать</button
				>
			{/if}
			{#if canManage && onPin}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={() => {
						actionsOpen = false;
						onPin(isPinned ? null : message.id);
					}}
					>{#if isPinned}<PinOff class="h-3.5 w-3.5" />{:else}<Pin class="h-3.5 w-3.5" />{/if}
					{isPinned ? strings.broadcasts.unpinAria : strings.broadcasts.pinMessageTitle}</button
				>
			{/if}
			{#if onSelectMessage}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={() => {
						actionsOpen = false;
						onSelectMessage?.(message.id);
					}}><Check class="h-3.5 w-3.5" /> {strings.broadcasts.chatActionSelect}</button
				>
			{/if}
			{#if canManage && canMuteAuthor && (onMuteUser || onUnmuteUser)}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-muted"
					onclick={() => (menuView = 'mute')}
					><ShieldBan class="h-3.5 w-3.5" /> {strings.broadcasts.chatActionMute}</button
				>
			{/if}
			{#if canManage || canDeleteOwn}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-destructive transition hover:bg-destructive/10"
					onclick={() => (menuView = 'delete')}
					><Trash2 class="h-3.5 w-3.5" /> {strings.broadcasts.chatActionDelete}</button
				>
			{/if}
			<div class="mt-1 border-t border-border/50 px-2 py-1.5 text-[10px] text-muted-foreground">
				<div class="flex items-center justify-between gap-2">
					<span>Отправлено</span>
					<span class="font-mono tabular-nums">{sentTimeFullLabel}</span>
				</div>
				<div class="mt-0.5 flex items-center justify-between gap-2">
					<span>В эфире</span>
					<span class="font-mono tabular-nums">{programTimeLabel ?? '—'}</span>
				</div>
				<div class="mt-0.5 flex items-center justify-between gap-2">
					<span>В главе</span>
					<span class="font-mono tabular-nums">{chapterTimeLabel ?? '—'}</span>
				</div>
			</div>
		{/if}
	</div>
{/if}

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
