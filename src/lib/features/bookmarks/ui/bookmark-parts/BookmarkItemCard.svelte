<script lang="ts">
	import ShareIcon from '$lib/features/share/ui/ShareIcon.svelte';
	import { bookmarkCoverAlt, formatBookmarkDate } from '$lib/features/client';
	import type { EnrichedBookmark } from '$lib/features/client';
	import type { SharedClipRef } from '$lib/features/services';
	import {
		bookmarkBookHref,
		bookmarkVolumeHref
	} from '$lib/features/bookmarks/model/bookmark-links';
	import BookmarkRow from '$lib/features/bookmarks/ui/BookmarkRow.svelte';
	import BookmarkSubtitle from '$lib/features/bookmarks/ui/BookmarkSubtitle.svelte';
	import VersionBadge from '$lib/features/bookmarks/ui/VersionBadge.svelte';
	import { Button } from '$lib/shared/ui/button';
	import { ReplayBadge } from '$lib/shared/ui/replay-badge';
	import { LiveBadge } from '$lib/shared/ui/live-badge';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { Check, Clock, Eye, EyeOff, Loader2, Pencil, Play, Quote, Trash2 } from '@lucide/svelte';
	import { bookmarkRowBlurhash, bookmarkRowCoverSrc, bookmarkRowTitle } from './bookmark-view';

	interface Props {
		item: EnrichedBookmark;
		href: string;
		shared: SharedClipRef | null;
		copied: boolean;
		sharing: boolean;
		eager?: boolean;
		programTimeSeconds?: number | null;
		onPlay: () => void;
		onShare: () => void;
		onToggleVisibility: () => void;
		onEdit: () => void;
		onDelete: () => void;
	}

	let {
		item,
		href,
		shared,
		copied,
		sharing,
		eager = false,
		programTimeSeconds = null,
		onPlay,
		onShare,
		onToggleVisibility,
		onEdit,
		onDelete
	}: Props = $props();

	const shareTitle = $derived(
		copied
			? strings.bookmarks.linkCopiedTitle
			: shared?.isPublic
				? strings.bookmarks.copyLinkTitle
				: shared
					? strings.bookmarks.activateAndCopyTitle
					: strings.bookmarks.shareBookmarkTitle
	);
	const canShare = $derived(!item.broadcastId && Boolean(item.chapter));
</script>

<BookmarkRow
	{href}
	title={bookmarkRowTitle(item)}
	coverSrc={bookmarkRowCoverSrc(item)}
	blurhash={bookmarkRowBlurhash(item)}
	coverAlt={bookmarkCoverAlt(item)}
	{eager}
>
	{#snippet badges()}
		{#if programTimeSeconds != null}
			<span
				class="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground"
				title={strings.bookmarks.bookmarkTimeInAir}
			>
				{formatDuration(programTimeSeconds)}
				<span class="font-normal text-muted-foreground">{strings.bookmarks.bookmarkTimeInAir}</span>
			</span>
		{/if}
		<span
			class="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary"
		>
			<Clock class="h-3 w-3" />
			<span>
				{formatDuration(item.timestampSeconds)}
				{#if item.endTimestampSeconds}
					– {formatDuration(item.endTimestampSeconds)}
				{/if}
				{#if programTimeSeconds != null}
					<span class="font-normal">· {strings.bookmarks.bookmarkTimeInChapter}</span>
				{/if}
			</span>
		</span>
		{#if item.broadcastId}
			{#if item.broadcastLive}
				<LiveBadge />
			{:else}
				<ReplayBadge />
			{/if}
		{:else}
			<span
				class="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
				>{strings.bookmarks.chapterBadge}</span
			>
		{/if}
		{#if item.createdAt}
			<span class="text-xxs text-muted-foreground/70">
				{formatBookmarkDate(item.createdAt)}
			</span>
		{/if}
		<VersionBadge
			versionId={item.versionId}
			hasMultipleVersions={item.hasMultipleVersions}
			class="text-xxs items-center"
		/>
		{#if shared}
			<span
				class="text-xxs inline-flex items-center rounded-md border px-2 py-0.5 font-semibold {shared.isPublic
					? 'border-success-500/40 bg-success-500/10 text-success-600 dark:text-success-400'
					: 'border-border bg-muted text-muted-foreground'}"
				>{shared.isPublic
					? strings.bookmarks.linkActiveBadge
					: strings.bookmarks.linkHiddenBadge}</span
			>
		{/if}
	{/snippet}
	{#snippet subtitle()}
		<BookmarkSubtitle
			broadcastId={item.broadcastId}
			broadcastBookTitle={item.broadcastBookTitle}
			broadcastVolumeTitle={item.broadcastVolumeTitle}
			bookTitle={item.book?.title}
			volumeTitle={item.volume?.title}
			bookHref={bookmarkBookHref(item)}
			volumeHref={bookmarkVolumeHref(item)}
		/>
	{/snippet}
	{#if item.note}
		<div
			class="mt-1.5 flex w-fit max-w-full items-start gap-1.5 rounded-lg bg-muted/40 px-2.5 py-1.5 text-xs text-foreground/90"
		>
			<Quote class="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
			<span class="wrap-break-word whitespace-pre-wrap italic">{item.note}</span>
		</div>
	{/if}
	{#snippet actions()}
		<Button size="sm" class="gap-1.5 font-medium" onclick={onPlay}>
			<Play class="h-3.5 w-3.5 fill-current" />
			<span>{strings.bookmarks.jumpToBookmark}</span>
		</Button>
		{#if canShare}
			<Button
				variant="ghost"
				size="icon"
				class="h-9 w-9 transition-colors {copied
					? 'bg-success-500/15 text-success-600 dark:text-success-400'
					: shared?.isPublic
						? 'text-success-600 hover:bg-success-500/10 dark:text-success-400'
						: 'text-muted-foreground hover:bg-primary/10 hover:text-primary'}"
				onclick={onShare}
				disabled={sharing}
				title={shareTitle}
				aria-label={strings.bookmarks.shareBookmarkTitle}
			>
				{#if sharing}
					<Loader2 class="h-4 w-4 animate-spin" />
				{:else if copied}
					<Check class="h-4 w-4" />
				{:else}
					<ShareIcon class="h-4 w-4" />
				{/if}
			</Button>
			{#if shared}
				<Button
					variant="ghost"
					size="icon"
					class="h-9 w-9 text-muted-foreground hover:bg-muted"
					onclick={onToggleVisibility}
					title={shared.isPublic
						? strings.bookmarks.hideLinkTitle
						: strings.bookmarks.activateLinkTitle}
					aria-label={shared.isPublic
						? strings.bookmarks.hideLinkTitle
						: strings.bookmarks.activateLinkTitle}
				>
					{#if shared.isPublic}
						<EyeOff class="h-4 w-4" />
					{:else}
						<Eye class="h-4 w-4" />
					{/if}
				</Button>
			{/if}
		{/if}
		<Button
			variant="ghost"
			size="icon"
			class="h-9 w-9 text-muted-foreground hover:bg-muted"
			onclick={onEdit}
			title={strings.bookmarks.editBookmarkTitle}
			aria-label={strings.bookmarks.editBookmarkTitle}
		>
			<Pencil class="h-4 w-4" />
		</Button>
		<Button
			variant="ghost"
			size="icon"
			class="h-9 w-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
			onclick={onDelete}
			title={strings.bookmarks.deleteBookmark}
			aria-label={strings.bookmarks.deleteBookmark}
		>
			<Trash2 class="h-4 w-4" />
		</Button>
	{/snippet}
</BookmarkRow>
