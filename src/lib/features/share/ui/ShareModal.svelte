<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import type { OfflineBook, OfflineChapter } from '$lib/features/offline-db';
	import { buildShareUrl, buildShareText, formatShareTime } from '$lib/shared/lib/share.js';
	import { strings } from '$lib/shared/constants';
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

	const origin = $derived(typeof window !== 'undefined' ? window.location.origin : '');
	const bookId = $derived(volume?.bookId || book?.id || '');
	const volumeId = $derived(volume?.id || '');

	const selectedChapter = $derived(resolveShareChapter(chapters, selectedChapterId));

	const shareUrl = $derived.by(() => {
		return buildShareUrl({
			origin,
			bookId,
			volumeId,
			chapterId: scope === 'chapter' ? selectedChapter?.id : null,
			timestamp: scope === 'chapter' && includeTimestamp ? customTimestamp : null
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
		userCustomTimestamp = defaultSeconds;
		userIncludeTimestamp = true;
		customTimeInput = null;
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
			<Card class="gap-3 p-3.5">
				<ShareChapterSelect
					{chapters}
					{selectedChapterId}
					onSelect={(chapterId) => (userSelectedChapterId = chapterId)}
				/>
				<ShareTimestampControls
					{includeTimestamp}
					{timeInputValue}
					onIncludeChange={(checked) => (userIncludeTimestamp = checked)}
					onTimeInput={(value) => (customTimeInput = value)}
					onTimeCommit={handleTimeInputBlur}
					onResetToCurrent={handleResetToCurrent}
					onResetToStart={handleResetToStart}
				/>
			</Card>
		{/if}

		<ShareDirectLink {shareUrl} copied={copiedLink} error={copyError} onCopy={handleCopyLink} />

		<ShareTextPreview text={shareText} copied={copiedText} onCopy={handleCopyText} />
	</div>

	{#snippet footer()}
		<ShareFooter
			{copiedLink}
			{canNativeShare}
			onClose={() => (open = false)}
			onShare={handleNativeShare}
		/>
	{/snippet}
</BaseModal>
