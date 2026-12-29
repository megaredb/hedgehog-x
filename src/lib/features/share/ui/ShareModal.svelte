<script lang="ts">
	import { untrack } from 'svelte';
	import { Clock } from '@lucide/svelte';
	import { Card } from '$lib/shared/ui/card';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { AdaptiveNavigator, type NavApi, type NavItem } from '$lib/shared/ui/adaptive-navigation';
	import {
		BookmarkEditorRangePanel,
		type EditorRange
	} from '$lib/features/bookmarks/ui/bookmark-parts';
	import type { OfflineBook, OfflineChapter } from '$lib/features/offline-db';
	import { buildShareUrl, buildShareText, formatShareTime } from '$lib/shared/lib/share.js';
	import { isCompactViewport, subscribeCompactViewport } from '$lib/shared/lib/device';
	import { strings } from '$lib/shared/constants';
	import {
		ShareChapterSelect,
		ShareDirectLink,
		ShareFooter,
		ShareScopeSwitch,
		ShareTextPreview,
		ShareVolumeCard,
		normalizeShareSeconds,
		resolveShareChapter,
		resolveShareChapterId,
		resolveShareIncludeTimestamp,
		resolveShareScope,
		type ShareScope,
		type ShareVolumeLike
	} from '$lib/features/share/ui/modal-parts';

	interface Props {
		open?: boolean;
		book?: { id?: string; title?: string } | OfflineBook | null;
		volume?: ShareVolumeLike | null;
		chapters?: OfflineChapter[];
		currentChapterId?: string | null;
		currentTime?: number;
	}

	let {
		open = $bindable(false),
		book = null,
		volume = null,
		chapters = [],
		currentChapterId = null,
		currentTime = 0
	}: Props = $props();

	let userScope = $state<ShareScope | null>(null);
	let userSelectedChapterId = $state<string | null>(null);
	let userIncludeTimestamp = $state<boolean | null>(null);
	let editorRange = $state<EditorRange>({ startSeconds: 0, hasEnd: false, endSeconds: 0 });
	let previewTime = $state(0);
	let compact = $state(isCompactViewport());

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	let copiedLink = $state(false);
	let copiedText = $state(false);
	let copyError = $state('');

	let linkTimeout: ReturnType<typeof setTimeout> | null = null;
	let textTimeout: ReturnType<typeof setTimeout> | null = null;
	let wasOpen = false;

	function handleModalClose() {
		userScope = null;
		userSelectedChapterId = null;
		userIncludeTimestamp = null;
		editorRange = { startSeconds: 0, hasEnd: false, endSeconds: 0 };
		copiedLink = false;
		copiedText = false;
		if (linkTimeout) clearTimeout(linkTimeout);
		if (textTimeout) clearTimeout(textTimeout);
		linkTimeout = null;
		textTimeout = null;
	}

	const defaultScope = $derived(resolveShareScope(chapters, currentChapterId, null));
	const scope = $derived(resolveShareScope(chapters, currentChapterId, userScope));

	const selectedChapterId = $derived(
		resolveShareChapterId(chapters, currentChapterId, userSelectedChapterId)
	);

	const defaultSeconds = $derived(normalizeShareSeconds(currentTime));
	const customTimestamp = $derived(editorRange.startSeconds);
	const includeTimestamp = $derived(
		resolveShareIncludeTimestamp(defaultScope, defaultSeconds, userIncludeTimestamp)
	);

	const selectedChapter = $derived(resolveShareChapter(chapters, selectedChapterId));
	const maxDuration = $derived(normalizeShareSeconds(selectedChapter?.durationSeconds ?? 0));
	const hasEnd = $derived(editorRange.hasEnd && editorRange.endSeconds > customTimestamp);

	$effect(() => {
		if (!open) {
			wasOpen = false;
			return;
		}
		if (wasOpen) return;
		wasOpen = true;
		const start = untrack(() => defaultSeconds);
		editorRange = {
			startSeconds: start,
			hasEnd: false,
			endSeconds: Math.min(Math.max(1, maxDuration), start + 60)
		};
		previewTime = start;
	});

	$effect(() => {
		if (!open) return;
		const max = Math.max(0, maxDuration);
		if (editorRange.startSeconds > max) editorRange.startSeconds = max;
		if (editorRange.endSeconds > max) editorRange.endSeconds = max;
		if (editorRange.hasEnd && editorRange.endSeconds <= editorRange.startSeconds) {
			editorRange.hasEnd = false;
		}
	});

	function handleChapterSelect(chapterId: string) {
		userSelectedChapterId = chapterId;
	}

	const origin = $derived(typeof window !== 'undefined' ? window.location.origin : '');
	const bookId = $derived(volume?.bookId || book?.id || '');
	const volumeId = $derived(volume?.id || '');

	const shareUrl = $derived.by(() => {
		return buildShareUrl({
			origin,
			bookId,
			volumeId,
			chapterId: scope === 'chapter' ? selectedChapter?.id : null,
			timestamp: scope === 'chapter' && includeTimestamp ? customTimestamp : null,
			endTimestamp:
				scope === 'chapter' && includeTimestamp && hasEnd ? editorRange.endSeconds : null
		});
	});

	const shareTitle = $derived.by(() => {
		if (scope === 'chapter' && selectedChapter) {
			return strings.share.shareTitleChapter(
				selectedChapter.title,
				volume?.title || strings.share.volumeFallback
			);
		}
		return strings.share.shareTitleVolume(volume?.title || strings.share.volumeFallback);
	});

	const shareText = $derived.by(() => {
		return buildShareText({
			bookTitle: book?.title,
			volumeTitle: volume?.title,
			volumeNumber: volume?.volumeNumber,
			chapterTitle: scope === 'chapter' ? selectedChapter?.title : null,
			chapterNumber: scope === 'chapter' ? selectedChapter?.chapterNumber : null,
			timestamp: customTimestamp,
			includeTimestamp: scope === 'chapter' && includeTimestamp,
			url: shareUrl
		});
	});

	const canNativeShare = $derived(
		typeof navigator !== 'undefined' && typeof navigator.share === 'function'
	);

	function handleScopeSelect(next: ShareScope) {
		userScope = next;
		if (next === 'chapter' && !userSelectedChapterId && chapters.length > 0) {
			userSelectedChapterId = chapters[0].id;
		}
	}

	function handleResetToCurrent() {
		editorRange.startSeconds = defaultSeconds;
		userIncludeTimestamp = true;
	}

	function handleResetToStart() {
		editorRange.startSeconds = 0;
		userIncludeTimestamp = true;
	}

	function handleIncludeChange(checked: boolean) {
		userIncludeTimestamp = checked;
	}

	async function handleCopyLink() {
		copyError = '';
		if (typeof navigator === 'undefined' || !navigator.clipboard) {
			copyError = strings.share.clipboardUnavailable;
			return;
		}
		try {
			await navigator.clipboard.writeText(shareUrl);
			copiedLink = true;
			if (linkTimeout) clearTimeout(linkTimeout);
			linkTimeout = setTimeout(() => {
				copiedLink = false;
			}, 2000);
		} catch {
			copyError = strings.share.copyFailedManual;
		}
	}

	async function handleCopyText() {
		if (typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(shareText);
			copiedText = true;
			if (textTimeout) clearTimeout(textTimeout);
			textTimeout = setTimeout(() => {
				copiedText = false;
			}, 2000);
		} catch {
			/* ignore clipboard failure */
		}
	}

	async function handleNativeShare() {
		try {
			if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
				await navigator.share({
					title: shareTitle,
					text: shareText,
					url: shareUrl
				});
				return;
			}
		} catch (err: unknown) {
			if (err instanceof Error && err.name === 'AbortError') {
				return;
			}
		}
		await handleCopyLink();
	}

	function closeShare() {
		handleModalClose();
		open = false;
	}
</script>

{#snippet timestampEditor()}
	<div class="space-y-3">
		<label class="flex cursor-pointer items-center gap-2 text-xs font-medium select-none">
			<input
				type="checkbox"
				checked={includeTimestamp}
				onchange={(event) => handleIncludeChange(event.currentTarget.checked)}
				class="h-4 w-4 rounded border-input text-primary focus:ring-primary"
			/>
			<span class="flex items-center gap-1">
				<Clock class="h-3.5 w-3.5 text-muted-foreground" />
				<span>{strings.share.setTimestamp}</span>
			</span>
		</label>

		<BookmarkEditorRangePanel
			bind:range={editorRange}
			bind:previewTime
			{maxDuration}
			isPreviewPlaying={false}
			canPreview={false}
			onTogglePreview={() => {}}
			borderless
		/>

		<div class="flex items-center justify-end gap-2">
			<Button
				type="button"
				variant="ghost"
				size="sm"
				class="h-6 px-2 text-[11px] text-primary hover:underline"
				onclick={handleResetToCurrent}
			>
				{strings.share.resetToCurrent}
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="sm"
				class="h-6 px-2 text-[11px] text-muted-foreground hover:underline"
				onclick={handleResetToStart}
			>
				{strings.share.startOfChapter}
			</Button>
		</div>
	</div>
{/snippet}

{#snippet shareBody(api: NavApi | null)}
	<div class="flex flex-col gap-5 py-2">
		{#if volume}
			<ShareVolumeCard {volume} bookTitle={book?.title} />
		{/if}

		<ShareScopeSwitch {scope} onSelect={handleScopeSelect} />

		{#if scope === 'chapter'}
			{#if compact}
				<div class="space-y-2">
					<button
						type="button"
						class="w-full rounded-2xl border border-border/60 bg-muted/20 p-3 text-left transition hover:bg-muted/40"
						aria-haspopup="dialog"
						onclick={() => api?.push('chapter')}
					>
						<span
							class="block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
						>
							Глава
						</span>
						<span class="mt-0.5 block truncate text-sm font-medium">
							{selectedChapter?.title ?? 'Выбрать главу'}
						</span>
					</button>
					<button
						type="button"
						class="w-full rounded-2xl border border-border/60 bg-muted/20 p-3 text-left transition hover:bg-muted/40"
						aria-haspopup="dialog"
						onclick={() => api?.push('timestamp')}
					>
						<span
							class="block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
						>
							Таймкод
						</span>
						<span class="mt-0.5 block text-sm font-medium">
							{includeTimestamp ? formatShareTime(customTimestamp) : 'Не указан'}
						</span>
					</button>
				</div>
			{:else}
				<Card class="gap-3 p-3.5">
					<ShareChapterSelect {chapters} {selectedChapterId} onSelect={handleChapterSelect} />
					{@render timestampEditor()}
				</Card>
			{/if}
		{/if}

		<ShareDirectLink {shareUrl} copied={copiedLink} error={copyError} onCopy={handleCopyLink} />

		<ShareTextPreview text={shareText} copied={copiedText} onCopy={handleCopyText} />
	</div>
{/snippet}

{#snippet chapterLayer(api: NavApi)}
	<ShareChapterSelect
		inline
		{chapters}
		{selectedChapterId}
		onSelect={(chapterId) => {
			handleChapterSelect(chapterId);
			api.back();
		}}
	/>
{/snippet}

{#snippet timestampLayer(api: NavApi)}
	<div class="space-y-4 pb-1">
		{@render timestampEditor()}
		<Button type="button" class="w-full" onclick={() => api.back()}>Готово</Button>
	</div>
{/snippet}

{#snippet shareFooter()}
	<ShareFooter {copiedLink} {canNativeShare} onClose={closeShare} onShare={handleNativeShare} />
{/snippet}

{#if compact}
	<AdaptiveNavigator
		bind:open
		initialId="main"
		ariaLabel={strings.share.title}
		onClose={handleModalClose}
		items={[
			{
				id: 'main',
				title: strings.share.title,
				description: strings.share.description,
				isRoot: true,
				content: shareBody,
				footer: shareFooter,
				mobile: { presentation: 'replace' }
			},
			{
				id: 'chapter',
				title: 'Выбор главы',
				content: chapterLayer,
				mobile: { presentation: 'replace' }
			},
			{
				id: 'timestamp',
				title: 'Выбор таймкода',
				content: timestampLayer,
				mobile: { presentation: 'replace' }
			}
		] as NavItem[]}
	/>
{:else}
	<BaseModal
		bind:open
		title={strings.share.title}
		description={strings.share.description}
		widthClass="sm:max-w-lg"
		onClose={handleModalClose}
	>
		{@render shareBody(null)}
		{#snippet footer()}
			{@render shareFooter()}
		{/snippet}
	</BaseModal>
{/if}
