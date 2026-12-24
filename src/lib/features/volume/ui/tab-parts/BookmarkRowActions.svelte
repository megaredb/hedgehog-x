<script lang="ts">
	import ShareIcon from '$lib/features/share/ui/ShareIcon.svelte';
	import { Check, Eye, EyeOff, Loader2, Pencil, Play, Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import type { SharedClipRef } from '$lib/features/services';
	import { bookmarkShareTitle } from './bookmarks-view';

	interface Props {
		/** A shared clip exists for this bookmark (its visibility badge is rendered by the row). */
		shared: SharedClipRef | null;
		copied: boolean;
		sharing: boolean;
		/** The bookmark has a chapter, so the clip actions are available. */
		canShare: boolean;
		onPlay: () => void;
		onShare: () => void;
		onToggleVisibility: () => void;
		onEdit: () => void;
		onDelete: () => void;
	}

	let {
		shared,
		copied,
		sharing,
		canShare,
		onPlay,
		onShare,
		onToggleVisibility,
		onEdit,
		onDelete
	}: Props = $props();

	const ghostIconClass = 'h-9 w-9 rounded-xl text-muted-foreground hover:bg-muted';

	const shareClass = $derived(
		copied
			? 'bg-success-500/15 text-success-600 dark:text-success-400'
			: shared?.isPublic
				? 'text-success-600 hover:bg-success-500/10 dark:text-success-400'
				: 'text-muted-foreground hover:bg-primary/10 hover:text-primary'
	);
	const shareTitle = $derived(bookmarkShareTitle(copied, shared));
	const visibilityTitle = $derived(
		shared?.isPublic ? strings.bookmarks.hideLinkTitle : strings.bookmarks.activateLinkTitle
	);
</script>

<div class="flex shrink-0 items-center justify-end gap-2">
	<Button size="sm" class="gap-1.5 rounded-xl font-medium" onclick={onPlay}>
		<Play class="h-3.5 w-3.5 fill-current" />
		<span>{strings.bookmarks.jumpToBookmark}</span>
	</Button>
	{#if canShare}
		<Button
			variant="ghost"
			size="icon"
			class="h-9 w-9 rounded-xl transition-colors {shareClass}"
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
				class={ghostIconClass}
				onclick={onToggleVisibility}
				title={visibilityTitle}
				aria-label={visibilityTitle}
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
		class={ghostIconClass}
		onclick={onEdit}
		title={strings.bookmarks.editBookmarkTitle}
		aria-label={strings.bookmarks.editBookmarkTitle}
	>
		<Pencil class="h-4 w-4" />
	</Button>
	<Button
		variant="ghost"
		size="icon"
		class="{ghostIconClass} hover:bg-destructive/10 hover:text-destructive"
		onclick={onDelete}
		title={strings.bookmarks.deleteBookmark}
		aria-label={strings.bookmarks.deleteBookmark}
	>
		<Trash2 class="h-4 w-4" />
	</Button>
</div>
