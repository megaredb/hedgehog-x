<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import type { OfflineBook, OfflineChapter } from '$lib/features/offline-db';
	import { buildShareUrl, buildShareText, formatShareTime } from '$lib/shared/lib/share.js';
	import { strings } from '$lib/shared/constants';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { Button } from '$lib/shared/ui/button';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import {
		ShareChapterSelect,
		ShareDirectLink,
		ShareFooter,
		ShareScopeSwitch,
		ShareTextPreview,
		ShareTimestampControls,
		ShareVolumeCard,
		normalizeShareSeconds,
		parseShareTimeInput,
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
	let userCustomTimestamp = $state<number | null>(null);
	let customTimeInput = $state<string | null>(null);
	let userRangeEnd = $state<number | null>(null);
	let compact = $state(false);
	let selectionLayer = $state<'chapter' | 'timestamp' | null>(null);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	let copiedLink = $state(false);
	let copiedText = $state(false);
	let copyError = $state('');

	let linkTimeout: ReturnType<typeof setTimeout> | null = null;
	let textTimeout: ReturnType<typeof setTimeout> | null = null;

	function handleModalClose() {
		userScope = null;
		userSelectedChapterId = null;
		userIncludeTimestamp = null;
		userCustomTimestamp = null;
		customTimeInput = null;
		userRangeEnd = null;
		selectionLayer = null;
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
	const customTimestamp = $derived(userCustomTimestamp ?? defaultSeconds);

	const timeInputValue = $derived(customTimeInput ?? formatShareTime(customTimestamp));

	function handleTimeInputBlur() {
		if (customTimeInput !== null) {
			userCustomTimestamp = parseShareTimeInput(customTimeInput);
			userIncludeTimestamp = true;
			customTimeInput = null;
		}
	}

	const includeTimestamp = $derived(
		resolveShareIncludeTimestamp(defaultScope, defaultSeconds, userIncludeTimestamp)
	);

	const selectedChapter = $derived(resolveShareChapter(chapters, selectedChapterId));
	const maxDuration = $derived(normalizeShareSeconds(selectedChapter?.durationSeconds ?? 0));
	const hasEnd = $derived(userRangeEnd !== null && userRangeEnd > customTimestamp);
	const endSeconds = $derived(
		userRangeEnd ?? Math.min(Math.max(0, maxDuration), customTimestamp + 60)
	);

	function handleChapterSelect(chapterId: string) {
		userSelectedChapterId = chapterId;
		userRangeEnd = null;
	}

	function handleTimestampChange(seconds: number) {
		const next = Math.max(0, Math.min(maxDuration || seconds, Math.floor(seconds)));
		userCustomTimestamp = next;
		userIncludeTimestamp = true;
		customTimeInput = null;
		if (userRangeEnd !== null) {
			userRangeEnd = Math.min(maxDuration || next + 1, Math.max(next + 1, userRangeEnd));
		}
	}

	function handleToggleEnd(checked: boolean) {
		if (!checked) {
			userRangeEnd = null;
			return;
		}
		userIncludeTimestamp = true;
		userRangeEnd = Math.min(
			Math.max(maxDuration, customTimestamp + 1),
			Math.max(customTimestamp + 1, customTimestamp + 60)
		);
	}

	function handleEndChange(seconds: number) {
		const next = Math.floor(seconds);
		if (next <= customTimestamp) return;
		userRangeEnd = Math.min(maxDuration || next, next);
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
			endTimestamp: scope === 'chapter' && includeTimestamp && hasEnd ? userRangeEnd : null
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
		selectionLayer = null;
		userScope = next;
		if (next === 'chapter' && !userSelectedChapterId && chapters.length > 0) {
			userSelectedChapterId = chapters[0].id;
		}
	}

	function handleResetToCurrent() {
		userCustomTimestamp = defaultSeconds;
		userIncludeTimestamp = true;
		customTimeInput = null;
		if (userRangeEnd !== null) userRangeEnd = Math.max(userRangeEnd, defaultSeconds + 1);
	}

	function handleResetToStart() {
		userCustomTimestamp = 0;
		userIncludeTimestamp = true;
		customTimeInput = null;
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
</script>

<BaseModal
	mobileDrawer
	bind:open
	title={strings.share.title}
	description={strings.share.description}
	widthClass="sm:max-w-lg"
	onClose={handleModalClose}
>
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
						onclick={() => (selectionLayer = 'chapter')}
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
						onclick={() => (selectionLayer = 'timestamp')}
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
					<ShareTimestampControls
						{includeTimestamp}
						{timeInputValue}
						{maxDuration}
						timestampSeconds={customTimestamp}
						{endSeconds}
						{hasEnd}
						onIncludeChange={(checked) => (userIncludeTimestamp = checked)}
						onTimeInput={(value) => (customTimeInput = value)}
						onTimeCommit={handleTimeInputBlur}
						onTimestampChange={handleTimestampChange}
						onResetToCurrent={handleResetToCurrent}
						onResetToStart={handleResetToStart}
						onToggleEnd={handleToggleEnd}
						onEndChange={handleEndChange}
					/>
				</Card>
			{/if}
		{/if}

		<ShareDirectLink {shareUrl} copied={copiedLink} error={copyError} onCopy={handleCopyLink} />

		<ShareTextPreview text={shareText} copied={copiedText} onCopy={handleCopyText} />
	</div>

	{#if compact}
		<BottomDrawer
			open={selectionLayer !== null}
			title={selectionLayer === 'chapter' ? 'Выбор главы' : 'Выбор таймкода'}
			overlayClass="z-[139]"
			class="!z-[140]"
			onCloseRequest={() => (selectionLayer = null)}
			onResizeClose={() => (selectionLayer = null)}
		>
			{#if selectionLayer === 'chapter'}
				<ShareChapterSelect
					{chapters}
					{selectedChapterId}
					onSelect={(chapterId) => {
						handleChapterSelect(chapterId);
						selectionLayer = null;
					}}
				/>
			{:else if selectionLayer === 'timestamp'}
				<ShareTimestampControls
					{includeTimestamp}
					{timeInputValue}
					{maxDuration}
					timestampSeconds={customTimestamp}
					{endSeconds}
					{hasEnd}
					onIncludeChange={(checked) => (userIncludeTimestamp = checked)}
					onTimeInput={(value) => (customTimeInput = value)}
					onTimeCommit={handleTimeInputBlur}
					onTimestampChange={handleTimestampChange}
					onResetToCurrent={handleResetToCurrent}
					onResetToStart={handleResetToStart}
					onToggleEnd={handleToggleEnd}
					onEndChange={handleEndChange}
				/>
			{/if}
			{#snippet footer()}
				<Button type="button" class="w-full" onclick={() => (selectionLayer = null)}>Готово</Button>
			{/snippet}
		</BottomDrawer>
	{/if}

	{#snippet footer()}
		<ShareFooter
			{copiedLink}
			{canNativeShare}
			onClose={() => (open = false)}
			onShare={handleNativeShare}
		/>
	{/snippet}
</BaseModal>
