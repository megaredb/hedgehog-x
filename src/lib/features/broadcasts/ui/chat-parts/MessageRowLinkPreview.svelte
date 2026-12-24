<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { Bookmark as BookmarkIcon, Link as LinkIcon, ZoomIn } from '@lucide/svelte';
	import type { BroadcastChatRowMessage } from '$lib/entities/broadcast';
	import { linkLabel } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';

	interface Props {
		message: BroadcastChatRowMessage;
		link: string;
		canSaveClips: boolean;
		clipSaveStatus: Record<string, string>;
		onBookmarkClipId: (link: string) => string | null;
		isOwnSharedClip: (id: string) => boolean;
		onSaveSharedClip: (id: string) => void;
		onOpenImage?: (media: { src: string; alt: string; caption: string | null }) => void;
	}

	let {
		message,
		link,
		canSaveClips,
		clipSaveStatus,
		onBookmarkClipId,
		isOwnSharedClip,
		onSaveSharedClip,
		onOpenImage
	}: Props = $props();

	const label = $derived(linkLabel(link));
	const clipId = $derived(onBookmarkClipId(link));
</script>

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
			<span class="block truncate text-[10px] font-semibold">{message.linkTitle ?? label.host}</span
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
			<span class="text-[9px] text-muted-foreground">{strings.broadcasts.yourBookmarkLabel}</span>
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
			<span class="text-[9px] text-muted-foreground">{strings.broadcasts.availableBySubLabel}</span>
		{/if}
	</div>
{/if}
