<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import {
		Bookmark as BookmarkIcon,
		Clock,
		Link as LinkIcon,
		Pin,
		PinOff,
		Reply,
		ShieldBan,
		Trash2,
		X,
		ZoomIn
	} from '@lucide/svelte';
	import { isProtectedFromMute, type MuteDurationMinutes } from '$lib/broadcasts/domain';
	import {
		type BroadcastChatRowMessage,
		displayBody,
		linkFromText,
		linkLabel,
		reactionOptions,
		splitMentions
	} from '$lib/broadcasts/chat-view';
	import { formatDuration } from '$lib/utils/time';

	type Message = BroadcastChatRowMessage;

	interface Image {
		id: string;
		imageUrl: string;
		caption: string | null;
		showAtSeconds: number;
	}

	interface Props {
		message: Message;
		kind: string;
		currentUserId: string | null;
		mentionPattern: RegExp | null;
		images: Image[];
		timingIllustrations: boolean;
		pageTimelineTime: number;
		highlightedMessageId: string | null;
		pinnedMessageId?: string | null;
		hostUserId?: string | null;
		chatOpen: boolean;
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
		onOpenImage?: (media: { src: string; alt: string; caption: string | null }) => void;
	}

	let {
		message,
		kind,
		currentUserId,
		mentionPattern,
		images,
		timingIllustrations,
		pageTimelineTime,
		highlightedMessageId,
		pinnedMessageId = null,
		hostUserId = null,
		chatOpen,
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
		onOpenImage
	}: Props = $props();

	let modMenuOpen = $state(false);
	const isPinned = $derived(pinnedMessageId === message.id);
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
			taggedImages.some((image) => image.showAtSeconds > pageTimelineTime)
		)
	);
	const bodySegments = $derived(splitMentions(bodyText ?? '', mentionPattern));
</script>

<div
	id={'broadcast-message-' + message.id}
	in:fly={{ y: 8, duration: 180 }}
	class="chat-message-row flex w-full min-w-0 items-start gap-2.5"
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
					class="h-8 w-8 rounded-full object-cover"
					loading="lazy"
				/>{:else}<div
					class="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary"
				>
					{message.name.charAt(0).toUpperCase()}
				</div>{/if}
		</div>
		{#if subscribed}<span
				class="absolute -right-1 -bottom-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full text-[10px] font-bold ring-2 ring-card {lifetime
					? 'bg-amber-400 text-amber-950'
					: 'bg-emerald-500 text-white'}"
				title={lifetime ? 'Вечная подписка' : 'Активная подписка'}>{lifetime ? '∞' : '♛'}</span
			>{/if}
	</div>
	<div class="min-w-0 flex-1">
		<div class="flex items-center gap-1.5">
			<span class="truncate text-[11px] font-semibold">{message.name}</span>
			{#if message.role === 'admin'}
				<span
					class="rounded-full border border-violet-500/20 bg-violet-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-violet-700 dark:text-violet-300"
					>Админ</span
				>
			{:else if message.role === 'author'}
				<span
					class="rounded-full border border-sky-500/20 bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-sky-700 dark:text-sky-300"
					>Автор</span
				>
			{/if}
			{#if kind === 'published'}<span
					class="ml-auto shrink-0 font-mono text-[9px] text-muted-foreground"
					>{formatDuration(message.offsetSeconds)}</span
				>{/if}
		</div>
		<div
			class="chat-message-bubble mt-1 max-w-full min-w-0 rounded-2xl rounded-tl-sm border px-2.5 py-2 transition-colors duration-500 {lifetime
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
						{message.replyToName ?? 'Сообщение'}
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
				<div class="mt-1.5 flex flex-wrap gap-1.5">
					{#each taggedImages as tagged (tagged.id)}
						<button
							type="button"
							disabled={taggedSpoiler}
							onclick={() => {
								if (!taggedSpoiler) {
									onOpenImage?.({
										src: tagged.imageUrl,
										alt: tagged.caption ?? 'Иллюстрация',
										caption: tagged.caption
									});
								}
							}}
							aria-label={taggedSpoiler
								? 'Спойлер: иллюстрация скрыта до момента в эфире'
								: `Увеличить: ${tagged.caption ?? 'иллюстрация'}`}
							class="group relative overflow-hidden rounded-lg border border-border/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default"
						>
							<img
								src={tagged.imageUrl}
								alt={tagged.caption ?? 'Иллюстрация'}
								class="h-14 w-20 object-cover transition group-hover:scale-105 {taggedSpoiler
									? 'scale-110 blur-md select-none'
									: ''}"
								loading="lazy"
							/>
							{#if !taggedSpoiler}
								<span
									class="pointer-events-none absolute right-1 bottom-1 flex h-4 w-4 items-center justify-center rounded-full bg-black/65 text-white opacity-80 transition group-hover:opacity-100"
								>
									<ZoomIn class="h-2.5 w-2.5" />
								</span>
							{:else}
								<span
									class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30 text-[8px] font-bold tracking-wider text-white uppercase"
								>
									Спойлер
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
								aria-label="Увеличить изображение по ссылке"
							>
								<img
									src={message.linkImage}
									alt={message.linkTitle ?? ''}
									class="max-h-36 w-full rounded-lg object-cover transition group-hover:brightness-95"
									loading="lazy"
								/>
								<span
									class="pointer-events-none absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[9px] font-medium text-white opacity-85 transition group-hover:opacity-100"
								>
									<ZoomIn class="h-2.5 w-2.5" /> Увеличить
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
							<BookmarkIcon class="h-3 w-3" /> Закладка
						</span>
						{#if isOwnSharedClip(clipId)}
							<span class="text-[9px] text-muted-foreground">Ваша закладка</span>
						{:else if canSaveClips}
							<button
								type="button"
								class="rounded-md bg-primary/10 px-2 py-1 text-[9px] font-semibold text-primary transition hover:bg-primary/20 disabled:opacity-50"
								onclick={() => onSaveSharedClip(clipId)}
								disabled={Boolean(clipSaveStatus[clipId])}
							>
								{clipSaveStatus[clipId] ?? 'Добавить в закладки'}
							</button>
						{:else}
							<span class="text-[9px] text-muted-foreground">Доступно по подписке</span>
						{/if}
					</div>
				{/if}
			{/if}
			{#if chatOpen || canManage}
				<div class="mt-1.5 flex flex-wrap items-center gap-1">
					{#if chatOpen}
						<div class="flex min-w-0 flex-1 flex-wrap items-center gap-1">
							{#if kind === 'published'}
								{#each Object.entries(message.reactions ?? {}).sort((a, b) => b[1] - a[1]) as [emoji, count] (emoji)}
									<span
										class="rounded-full border border-border/40 bg-background/70 px-1.5 py-0.5 text-[10px] leading-none text-muted-foreground"
										>{emoji} {count}</span
									>
								{/each}
							{:else if currentUserId && currentUserId === message.userId}
								{#each Object.entries(message.reactions ?? {}).sort((a, b) => b[1] - a[1]) as [emoji, count] (emoji)}
									<span
										class="rounded-full border border-border/40 bg-background/70 px-1.5 py-0.5 text-[10px] leading-none text-muted-foreground"
										>{emoji} {count}</span
									>
								{/each}
							{:else}
								{#each reactionOptions(message) as emoji (emoji)}
									<button
										type="button"
										class="rounded-full border px-1.5 py-0.5 text-[10px] leading-none transition {message.myReaction ===
										emoji
											? 'border-transparent bg-primary/20 text-primary'
											: 'border-border/40 bg-background/70 hover:bg-muted'}"
										animate:flip={{ duration: 220 }}
										onclick={() => onReact(message.id, emoji)}
										aria-label={'Реакция ' + emoji}
										aria-pressed={message.myReaction === emoji}
										>{emoji}{#if message.reactions?.[emoji]}<span class="ml-0.5 text-[9px]"
												>{message.reactions[emoji]}</span
											>{/if}</button
									>
								{/each}
							{/if}
						</div>
						<button
							type="button"
							class="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] text-muted-foreground transition hover:bg-muted hover:text-foreground {kind ===
							'published'
								? '!hidden'
								: ''}"
							onclick={() => onReply(message)}
							aria-label="Ответить"><Reply class="h-3 w-3" /> Ответить</button
						>
					{/if}
					{#if canManage}
						<div class="ml-auto flex shrink-0 items-center gap-0.5">
							{#if onPin}
								<button
									type="button"
									class="inline-flex h-6 w-6 items-center justify-center rounded-full transition {isPinned
										? 'bg-primary/15 text-primary'
										: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
									onclick={() => onPin(isPinned ? null : message.id)}
									title={isPinned ? 'Открепить сообщение' : 'Закрепить сообщение'}
									aria-label={isPinned ? 'Открепить сообщение' : 'Закрепить сообщение'}
								>
									{#if isPinned}<PinOff class="h-3 w-3" />{:else}<Pin class="h-3 w-3" />{/if}
								</button>
							{/if}
							{#if canMuteAuthor}
								<button
									type="button"
									class="inline-flex h-6 w-6 items-center justify-center rounded-full transition {modMenuOpen
										? 'bg-amber-500/15 text-amber-500'
										: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
									onclick={() => (modMenuOpen = !modMenuOpen)}
									title="Действия модератора"
									aria-label="Действия модератора"
									aria-expanded={modMenuOpen}
								>
									<ShieldBan class="h-3 w-3" />
								</button>
							{/if}
							<button
								type="button"
								class="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
								onclick={() => onDelete(message.id)}
								title="Удалить сообщение"
								aria-label="Удалить сообщение"
							>
								<X class="h-3 w-3" />
							</button>
						</div>
					{/if}
				</div>
				{#if canManage && modMenuOpen && canMuteAuthor && message.userId}
					{@const targetId = message.userId}
					<div
						class="mt-1.5 flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-background/85 p-1.5 text-[10px]"
					>
						<span class="mr-1 inline-flex items-center gap-1 font-semibold text-muted-foreground">
							<Clock class="h-2.5 w-2.5" /> Мут:
						</span>
						<button
							type="button"
							class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300"
							onclick={() => {
								modMenuOpen = false;
								onMuteUser?.(targetId, 5, message.name);
							}}
						>
							5 мин
						</button>
						<button
							type="button"
							class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300"
							onclick={() => {
								modMenuOpen = false;
								onMuteUser?.(targetId, 15, message.name);
							}}
						>
							15 мин
						</button>
						<button
							type="button"
							class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-amber-500/20 hover:text-amber-600 dark:hover:text-amber-300"
							onclick={() => {
								modMenuOpen = false;
								onMuteUser?.(targetId, null, message.name);
							}}
						>
							До конца
						</button>
						{#if onPurgeUser}
							<button
								type="button"
								class="ml-auto inline-flex items-center gap-1 rounded-md bg-destructive/10 px-2 py-0.5 font-semibold text-destructive transition hover:bg-destructive/20"
								onclick={() => {
									modMenuOpen = false;
									onPurgeUser(targetId, message.name);
								}}
							>
								<Trash2 class="h-2.5 w-2.5" /> Удалить все
							</button>
						{/if}
					</div>
				{/if}
			{/if}
		</div>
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
