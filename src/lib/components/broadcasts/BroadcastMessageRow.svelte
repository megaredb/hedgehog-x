<script lang="ts">
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import { Bookmark as BookmarkIcon, Link as LinkIcon, Reply, X } from '@lucide/svelte';
	import {
		displayBody,
		linkFromText,
		linkLabel,
		reactionOptions,
		splitMentions
	} from '$lib/broadcasts/chat-view';
	import { formatDuration } from '$lib/utils/time';

	interface Message {
		id: string;
		userId: string | null;
		name: string;
		role?: string;
		avatar: string | null;
		body: string;
		createdAt: Date | string;
		offsetSeconds: number;
		replyToId?: string | null;
		replyToName?: string | null;
		replyToBody?: string | null;
		linkUrl?: string | null;
		linkTitle?: string | null;
		linkDescription?: string | null;
		linkImage?: string | null;
		taggedIllustrationIds?: string[];
		subscription?: 'none' | 'active' | 'lifetime';
		reactions?: Record<string, number>;
		myReaction?: string | null;
	}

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
		onDelete
	}: Props = $props();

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
	class:blurred={taggedSpoiler}
	class:has-reply={Boolean(message.replyToId)}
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
				<div class="mt-1.5 flex flex-wrap gap-1">
					{#each taggedImages as tagged (tagged.id)}
						<img
							src={tagged.imageUrl}
							alt={tagged.caption ?? 'Иллюстрация'}
							class="h-14 w-20 rounded-lg border border-border/40 object-cover"
							loading="lazy"
						/>
					{/each}
				</div>
			{/if}
			{#if link}
				{@const label = linkLabel(link)}
				{@const clipId = onBookmarkClipId(link)}
				<button
					type="button"
					onclick={() => window.open(link, '_blank', 'noopener,noreferrer')}
					class="mt-1.5 flex w-full flex-col gap-2 overflow-hidden rounded-xl border border-border/50 bg-background/60 p-2 text-left transition hover:bg-muted/60"
				>
					{#if message.linkImage}<img
							src={message.linkImage}
							alt=""
							class="max-h-36 w-full rounded-lg object-cover"
							loading="lazy"
						/>{/if}
					<span class="flex w-full items-center gap-2">
						{#if message.linkImage}<img
								src={message.linkImage}
								alt=""
								class="h-10 w-10 shrink-0 rounded-lg object-cover"
								loading="lazy"
							/>{:else}<span
								class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
								><LinkIcon class="h-4 w-4" /></span
							>{/if}
						<span class="min-w-0 flex-1">
							<span class="block truncate text-[10px] font-semibold"
								>{message.linkTitle ?? label.host}</span
							>
							<span class="line-clamp-2 text-[9px] text-muted-foreground"
								>{message.linkDescription ?? label.host + label.path}</span
							>
						</span>
					</span>
				</button>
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
			{#if chatOpen}
				<div class="mt-1.5 flex items-end gap-1">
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
					{#if canManage}
						<button
							type="button"
							class="inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[9px] text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
							onclick={() => onDelete(message.id)}
							aria-label="Удалить сообщение"
						>
							<X class="h-3 w-3" />
						</button>
					{/if}
				</div>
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
	.chat-message-row.has-reply {
		max-height: 10rem;
		overflow: hidden;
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
	.blurred {
		filter: blur(5px);
		pointer-events: none;
		user-select: none;
	}
</style>
