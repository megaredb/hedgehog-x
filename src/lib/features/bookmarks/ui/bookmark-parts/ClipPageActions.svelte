<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { BookOpen, Bookmark as BookmarkIcon, Check, Copy, Crown, Loader2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import type { ClipSaveState } from './clip-view';

	interface Props {
		fullChapterHref: string;
		copied: boolean;
		onCopy: () => void;
		isOwner: boolean;
		alreadySaved: boolean;
		isAuthenticated: boolean;
		canSave: boolean;
		saveState: ClipSaveState;
		saveError: string;
		bookmarksHref: string;
		authHref: string;
		subscriptionHref: string;
		onSave: () => void;
	}

	let {
		fullChapterHref,
		copied,
		onCopy,
		isOwner,
		alreadySaved,
		isAuthenticated,
		canSave,
		saveState,
		saveError,
		bookmarksHref,
		authHref,
		subscriptionHref,
		onSave
	}: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-2.5">
	<Button href={fullChapterHref} class="gap-2 rounded-xl font-semibold">
		<BookOpen class="h-4 w-4" />
		<span>{strings.clipPage.listenFullChapter}</span>
	</Button>
	<Button variant="outline" class="gap-2 rounded-xl" onclick={onCopy}>
		{#if copied}
			<Check class="h-4 w-4 text-success-500" />
			<span>{strings.clipPage.linkCopied}</span>
		{:else}
			<Copy class="h-4 w-4" />
			<span>{strings.clipPage.copyLink}</span>
		{/if}
	</Button>
	{#if isOwner}
		<!-- Own share: nothing to save for the author -->
	{:else if alreadySaved}
		<Button variant="outline" class="gap-2 rounded-xl" href={bookmarksHref}>
			<Check class="h-4 w-4 text-success-500" />
			<span>{strings.clipPage.alreadySaved}</span>
		</Button>
	{:else if !isAuthenticated}
		<Button variant="outline" class="gap-2 rounded-xl" href={authHref}>
			<BookmarkIcon class="h-4 w-4" />
			<span>{strings.clipPage.signInToSave}</span>
		</Button>
	{:else if !canSave}
		<Button variant="outline" class="gap-2 rounded-xl" href={subscriptionHref}>
			<Crown class="h-4 w-4 text-warning-500" />
			<span>{strings.clipPage.saveNeedsSub}</span>
		</Button>
	{:else if saveState === 'saved'}
		<Button variant="outline" class="gap-2 rounded-xl" href={bookmarksHref}>
			<Check class="h-4 w-4 text-success-500" />
			<span>{strings.clipPage.savedToMyBookmarks}</span>
		</Button>
	{:else}
		<Button
			variant="outline"
			class="gap-2 rounded-xl"
			onclick={onSave}
			disabled={saveState === 'saving'}
		>
			{#if saveState === 'saving'}
				<Loader2 class="h-4 w-4 animate-spin" />
				<span>{strings.common.saving}</span>
			{:else}
				<BookmarkIcon class="h-4 w-4" />
				<span>{strings.clipPage.saveToBookmarks}</span>
			{/if}
		</Button>
	{/if}
</div>
{#if saveError}
	<p class="text-xs text-destructive" role="alert">
		{saveError}
		{#if isAuthenticated && !canSave}
			<a href={subscriptionHref} class="underline">{strings.clipPage.subscribeLink}</a>
		{/if}
	</p>
{/if}
