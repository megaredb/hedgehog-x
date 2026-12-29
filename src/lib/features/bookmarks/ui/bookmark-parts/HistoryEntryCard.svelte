<script lang="ts">
	import { CheckCircle2, Clock, Play } from '@lucide/svelte';
	import { bookmarkCoverAlt } from '$lib/features/client';
	import {
		bookmarkBookHref,
		bookmarkVolumeHref
	} from '$lib/features/bookmarks/model/bookmark-links';
	import BookmarkRow from '$lib/features/bookmarks/ui/BookmarkRow.svelte';
	import BookmarkSubtitle from '$lib/features/bookmarks/ui/BookmarkSubtitle.svelte';
	import VersionBadge from '$lib/features/bookmarks/ui/VersionBadge.svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Progress } from '$lib/shared/ui/progress';
	import { ReplayBadge } from '$lib/shared/ui/replay-badge';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import { bookmarkRowBlurhash, bookmarkRowCoverSrc, bookmarkRowTitle } from './bookmark-view';
	import {
		historyListenedDelta,
		historyProgress,
		historySessionTime,
		type HistoryViewEntry
	} from './history-view';

	interface Props {
		item: HistoryViewEntry;
		href: string;
		eager?: boolean;
		onResume: () => void;
	}

	let { item, href, eager = false, onResume }: Props = $props();

	const progress = $derived(historyProgress(item));
	const deltaLabel = $derived(historyListenedDelta(item.listenedSeconds));
	const sessionTime = $derived(historySessionTime(item.endedAt));
	const title = $derived(bookmarkRowTitle(item));
</script>

<BookmarkRow
	variant="history"
	{href}
	{title}
	coverSrc={bookmarkRowCoverSrc(item)}
	blurhash={bookmarkRowBlurhash(item)}
	coverAlt={bookmarkCoverAlt(item)}
	{eager}
>
	{#snippet badges()}
		{#if progress.isFinished}
			<span
				class="inline-flex items-center gap-1 rounded-md bg-success-500/10 px-2 py-0.5 text-xs font-semibold text-success-500"
			>
				<CheckCircle2 class="h-3 w-3" />
				<span>{strings.history.completed}</span>
			</span>
		{:else}
			<span
				class="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
			>
				<Clock class="h-3 w-3" />
				<span>{progress.percent}%</span>
			</span>
		{/if}

		{#if item.broadcastId}
			{#if item.broadcastLive}
				<span
					class="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-2 py-0.5 text-xs font-semibold text-violet-500"
					>{strings.broadcasts.statusLiveShort}</span
				>
			{:else}
				<ReplayBadge />
			{/if}
		{/if}
		{#if sessionTime}
			<span class="font-mono text-xs text-muted-foreground">
				{sessionTime}
			</span>
		{/if}
		{#if deltaLabel}
			<span
				title={strings.history.listenedHint}
				class="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
			>
				{deltaLabel}
			</span>
		{/if}
		<VersionBadge
			versionId={item.versionId}
			hasMultipleVersions={item.hasMultipleVersions}
			class="text-xxs items-center"
		/>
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
	{#snippet actions()}
		<Button size="sm" class="gap-1.5 font-medium" onclick={onResume}>
			<Play class="h-3.5 w-3.5 fill-current" />
			<span>{strings.history.resume}</span>
		</Button>
	{/snippet}
	<div class="w-full space-y-1 pt-0.5">
		<Progress
			value={progress.percent}
			aria-label={strings.history.progressAria(title)}
			class="h-1.5 w-full"
		/>
		<div class="text-xxs flex w-full justify-between text-muted-foreground">
			<span>{formatDuration(item.endPositionSeconds)}</span>
			<span>{formatDuration(progress.duration)}</span>
		</div>
	</div>
</BookmarkRow>
