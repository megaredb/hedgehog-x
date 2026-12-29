<script lang="ts">
	import { pageTitle, strings } from '$lib/shared/constants';
	import { SvelteSet } from 'svelte/reactivity';
	import { ArrowLeft } from '@lucide/svelte';
	import { page } from '$app/state';
	import { fly } from 'svelte/transition';
	import { audioStore } from '$lib/features/audio-player';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { ImageLightbox } from '$lib/shared/ui/lightbox';
	import BookmarkEditorModal from '$lib/features/bookmarks/ui/BookmarkEditorModal.svelte';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import BroadcastAccessGate from '$lib/features/broadcasts/ui/BroadcastAccessGate.svelte';
	import BroadcastMobileTabs from '$lib/features/broadcasts/ui/BroadcastMobileTabs.svelte';
	import BroadcastCollapsedControls from '$lib/features/broadcasts/ui/BroadcastCollapsedControls.svelte';
	import BroadcastStage from '$lib/features/broadcasts/ui/BroadcastStage.svelte';
	import BroadcastIllustrationGrid from '$lib/features/broadcasts/ui/BroadcastIllustrationGrid.svelte';
	import BroadcastEndedState from '$lib/features/broadcasts/ui/program-parts/BroadcastEndedState.svelte';
	import BroadcastForcedImageCard from '$lib/features/broadcasts/ui/program-parts/BroadcastForcedImageCard.svelte';
	import BroadcastDetailSidebar from '$lib/features/broadcasts/ui/program-parts/BroadcastDetailSidebar.svelte';
	import BroadcastChapterPickerContent from '$lib/features/broadcasts/ui/BroadcastChapterPickerContent.svelte';
	import { MAX_BROADCAST_ITEMS, getBroadcastProgramListenProgress } from '$lib/entities/broadcast';
	import { Button } from '$lib/shared/ui/button';
	import BroadcastCreateEditFlow from '$lib/features/broadcasts/ui/BroadcastCreateEditFlow.svelte';
	import { pluralRu } from '$lib/shared/lib/utils';
	import type { BroadcastsNewPageData } from '$lib/server/broadcasts-new-page';
	import type { BroadcastPageData } from '$lib/server/broadcasts-page';
	import { useBroadcastPage } from '$lib/features/broadcasts/model/page-controller.svelte';

	let { data }: { data: BroadcastPageData } = $props();
	const vm = useBroadcastPage(() => data);
	let endBroadcastConfirmOpen = $state(false);
	let mobileDrawerTab = $state<'illustrations' | 'program' | 'info' | 'bookmarks' | null>(null);
	let mobileDrawerOpen = $state(false);
	let mobileChaptersOpen = $state(false);
	let mobileChapterPickerRef = $state<{ confirm: () => void } | null>(null);
	let mobileChapterPickerCount = $state(0);
	let mobileChaptersApplying = $state(false);
	let mobileChaptersError = $state('');
	let mobileChaptersDirection = $state<1 | -1>(1);
	let endingBroadcast = $state(false);
	let programEditOpen = $state(false);
	let programEditData = $state<BroadcastsNewPageData | null>(null);
	let programEditLoading = $state(false);
	let programEditError = $state('');
	const broadcast = $derived(vm.broadcast);
	const bookmarkEditTarget = $derived(vm.bookmarkEditTarget);
	const bookmarkBusy = $derived(vm.bookmarkBusy);
	const kind = $derived(vm.kind);
	const programDurationSeconds = $derived(
		kind === 'published' ? vm.replayProgramDurationSeconds : broadcast.programDurationSeconds
	);
	const mobileTab = $derived(vm.mobileTab);
	const isExpanded = $derived(vm.isExpanded);
	const hasPlayer = $derived(vm.hasPlayer);
	const isChatCollapsed = $derived(vm.isChatCollapsed);
	const isCurrentBroadcast = $derived(vm.isCurrentBroadcast);
	const timeUntilStart = $derived(vm.timeUntilStart);
	const scheduledAtLabel = $derived(vm.scheduledAtLabel);
	const countdownLabel = $derived(vm.countdownLabel);
	const canZoom = $derived(vm.canZoom);
	const isHost = $derived(vm.isHost);
	const canManage = $derived(vm.canManage);
	const forcedImage = $derived(vm.forcedImage);
	const previewImage = $derived(vm.previewImage);
	const lightboxMedia = $derived(vm.lightboxMedia);
	const isIllustrationRevealed = vm.isIllustrationRevealed;
	const selectImage = vm.selectImage;
	const setMobileTab = vm.setMobileTab;
	const showChat = vm.showChat;
	const toggleExpanded = vm.toggleExpanded;
	const handleExpandedKeydown = vm.handleExpandedKeydown;
	const openPreviewLightbox = vm.openPreviewLightbox;
	const startListening = vm.startListening;
	const hostStartBroadcast = vm.hostStartBroadcast;
	const hostEndBroadcast = vm.hostEndBroadcast;
	const saveBookmarkEdit = vm.saveBookmarkEdit;

	async function openProgramEdit() {
		programEditLoading = true;
		programEditError = '';
		programEditData = null;
		try {
			const response = await fetch(
				'/api/broadcasts/create-options?edit=' + encodeURIComponent(broadcast.id),
				{ headers: { accept: 'application/json' } }
			);
			const payload = (await response.json().catch(() => null)) as
				{ error?: string } | BroadcastsNewPageData | null;
			if (!response.ok) {
				throw new Error(
					(payload && 'error' in payload && payload.error) || strings.broadcasts.formDrawerLoadError
				);
			}
			programEditData = payload as BroadcastsNewPageData;
			mobileDrawerOpen = false;
			mobileDrawerTab = null;
			programEditOpen = true;
		} catch (error) {
			programEditError =
				error instanceof Error ? error.message : strings.broadcasts.formDrawerLoadError;
		} finally {
			programEditLoading = false;
		}
	}

	const mobileProgramActiveItemId = $derived(
		vm.currentProgramItemId ?? broadcast.items[0]?.id ?? null
	);
	const mobileProgramProgress = $derived(
		getBroadcastProgramListenProgress(broadcast.items, broadcast.segments, {
			currentItemId: mobileProgramActiveItemId,
			currentAudioSeconds: kind === 'live' ? vm.liveOffset : null
		})
	);
	const mobileProgramLockedChapterIds = $derived.by(() => {
		const ids = new SvelteSet<string>();
		for (const item of broadcast.items) {
			if (
				item.id === mobileProgramActiveItemId ||
				mobileProgramProgress.byItemId.get(item.id)?.heard
			)
				ids.add(item.chapterId);
		}
		return [...ids];
	});
	const mobileProgramCurrentChapterId = $derived(
		broadcast.items.find((item) => item.id === mobileProgramActiveItemId)?.chapterId ?? null
	);
	const mobileProgramChapterProgressById = $derived.by(() => {
		const result: Record<string, number> = {};
		for (const item of broadcast.items) {
			const percent = mobileProgramProgress.byItemId.get(item.id)?.percent ?? 0;
			result[item.chapterId] = Math.max(result[item.chapterId] ?? 0, percent);
		}
		return result;
	});
	const mobileChaptersRemaining = $derived(
		Math.max(0, MAX_BROADCAST_ITEMS - broadcast.items.length)
	);

	async function applyMobileChapterSelection(selectedChapterIds: string[]) {
		if (mobileChaptersApplying) return;
		const selected = new Set(selectedChapterIds);
		const locked = new Set(mobileProgramLockedChapterIds);
		const existing = new Set(broadcast.items.map((item) => item.chapterId));
		const removals = broadcast.items.filter(
			(item) =>
				!selected.has(item.chapterId) &&
				!locked.has(item.chapterId) &&
				item.id !== mobileProgramActiveItemId
		);
		const additions = selectedChapterIds.filter((id) => !existing.has(id));
		if (removals.length === 0 && additions.length === 0) {
			mobileChaptersOpen = false;
			return;
		}
		mobileChaptersApplying = true;
		mobileChaptersError = '';
		try {
			for (const item of removals) {
				if (!item.id) continue;
				if ((await vm.hostRemoveProgramItem(item.id)) === false) {
					mobileChaptersError = strings.broadcasts.programRemoveError;
					return;
				}
			}
			if (additions.length > 0 && (await vm.hostAddProgramItems(additions)) === false) {
				mobileChaptersError = strings.broadcasts.programAddError;
				return;
			}
			mobileChaptersOpen = false;
		} catch {
			mobileChaptersError = strings.broadcasts.programAddError;
		} finally {
			mobileChaptersApplying = false;
		}
	}

	function openMobileChapters() {
		mobileChaptersDirection = 1;
		mobileChaptersOpen = true;
		mobileChapterPickerCount = 0;
		mobileChaptersError = '';
	}

	function mobileChapterFlyOut(node: Element) {
		const el = node as HTMLElement;
		el.style.position = 'absolute';
		el.style.top = '0';
		el.style.left = '0';
		el.style.width = '100%';
		return fly(node, {
			x: mobileChaptersDirection > 0 ? '-100%' : '100%',
			duration: 200,
			opacity: 1
		});
	}

	function closeMobileChapters() {
		if (mobileChaptersOpen) mobileChaptersDirection = -1;
		mobileChaptersOpen = false;
		mobileChapterPickerCount = 0;
		mobileChaptersError = '';
	}

	function handleMobileTabSelect(tab: (typeof vm)['mobileTab']) {
		closeMobileChapters();
		if (tab === 'overview' || tab === 'chat') {
			mobileDrawerOpen = false;
			setMobileTab(tab);
			return;
		}
		// The tab content opens as a drawer over the current page; the active
		// mobile background (overview/chat) must stay untouched underneath it.
		mobileDrawerTab = tab;
		mobileDrawerOpen = true;
	}

	function closeMobileTabDrawer() {
		mobileDrawerOpen = false;
	}

	function handleMobileDrawerAnimationEnd(nextOpen: boolean) {
		if (nextOpen || mobileDrawerOpen) return;
		mobileDrawerTab = null;
		closeMobileChapters();
	}

	$effect(() => {
		if (
			mobileTab !== 'overview' &&
			mobileTab !== 'chat' &&
			mobileDrawerTab === null &&
			!mobileDrawerOpen
		) {
			// Deep link ?tab=program still opens the drawer, but never changes
			// the underlying page behind it.
			mobileDrawerTab = mobileTab;
			mobileDrawerOpen = true;
			setMobileTab('overview');
		}
	});

	function requestEndBroadcast() {
		endBroadcastConfirmOpen = true;
	}

	async function confirmEndBroadcast() {
		if (endingBroadcast) return;
		endingBroadcast = true;
		try {
			const ok = await hostEndBroadcast();
			if (ok !== false) endBroadcastConfirmOpen = false;
		} finally {
			endingBroadcast = false;
		}
	}

	function cancelEndBroadcast() {
		if (!endingBroadcast) endBroadcastConfirmOpen = false;
	}
</script>

{#snippet mobileDrawerBack()}
	<button
		type="button"
		class="-ml-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		aria-label={strings.common.back}
		onclick={closeMobileChapters}
	>
		<ArrowLeft class="size-4" />
	</button>
{/snippet}

<svelte:window onkeydown={handleExpandedKeydown} />

<svelte:head>
	<title>{pageTitle(`${broadcast.title} — ${strings.broadcasts.detailTitleSuffix}`)}</title>
	<meta name="description" content={broadcast.description ?? strings.broadcasts.liveMetaFallback} />
	<meta property="og:type" content="website" />
	<meta property="og:title" content={pageTitle(broadcast.title)} />
	<meta
		property="og:description"
		content={broadcast.description ?? strings.broadcasts.liveMetaFallback}
	/>
	<meta
		property="og:image"
		content={new URL(broadcast.coverUrl ?? '/logo.webp', page.url.origin).href}
	/>
	<meta property="og:url" content={page.url.href} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={pageTitle(broadcast.title)} />
	<meta
		name="twitter:image"
		content={new URL(broadcast.coverUrl ?? '/logo.webp', page.url.origin).href}
	/>
</svelte:head>

<BroadcastCreateEditFlow
	data={programEditData}
	loading={programEditLoading}
	error={programEditError}
	onRetry={() => void openProgramEdit()}
	bind:open={programEditOpen}
	onClose={() => (programEditOpen = false)}
	initialStep="chapters"
/>

<div
	class="broadcast-shell relative overflow-hidden bg-black"
	class:has-player={hasPlayer}
	class:is-expanded={isExpanded}
>
	<BlurhashImage
		src={null}
		alt=""
		blurhash={broadcast.coverBlurhash ?? broadcast.volumeBlurhash}
		class="pointer-events-none absolute inset-0 h-full w-full scale-110 opacity-55 blur-2xl"
	/>
	<div class="pointer-events-none absolute inset-0 bg-black/35"></div>

	{#if data.isAuthenticated && (data.canWatch || vm.offlineReplayActive)}
		<h1 class="sr-only">{broadcast.title}</h1>
	{/if}

	{#if forcedImage}
		<BroadcastForcedImageCard image={forcedImage} hostName={broadcast.hostName} />
	{/if}

	{#if !data.isAuthenticated}
		<BroadcastAccessGate mode="auth" {broadcast} {kind} />
	{:else if !data.canWatch && !vm.offlineReplayActive}
		<BroadcastAccessGate mode="subscribe" {broadcast} {kind} />
	{:else if kind === 'ended'}
		<BroadcastEndedState coverUrl={broadcast.coverUrl} title={broadcast.title} />
	{:else}
		{#if isChatCollapsed}
			<BroadcastCollapsedControls
				{isExpanded}
				onToggleExpanded={toggleExpanded}
				onShowChat={showChat}
			/>
		{/if}
		<BroadcastMobileTabs
			mobileTab={mobileDrawerTab ?? mobileTab}
			{isHost}
			{isExpanded}
			mobileLabels={Boolean(broadcast.hostUserId)}
			onSelect={handleMobileTabSelect}
			onToggleExpanded={toggleExpanded}
		/>
		<div
			class="relative z-10 flex h-full min-h-0 flex-col gap-2 p-2 pt-16 sm:gap-3 sm:p-3 sm:pt-16 lg:flex-row lg:pt-3 lg:pr-3 landscape:flex-row landscape:pt-2"
		>
			<BroadcastStage
				{previewImage}
				{mobileTab}
				images={vm.programImages}
				{canZoom}
				timingIllustrations={vm.timingIllustrations}
				broadcastTitle={broadcast.title}
				hostName={broadcast.hostName}
				description={broadcast.description}
				{programDurationSeconds}
				programCount={broadcast.items.length}
				{kind}
				{countdownLabel}
				{scheduledAtLabel}
				{timeUntilStart}
				{canManage}
				autoStart={broadcast.autoStart}
				{isCurrentBroadcast}
				isPlaying={audioStore.isPlaying}
				hasQueue={audioStore.queue.length > 0}
				selectedImageId={vm.selectedImageId}
				isRevealed={isIllustrationRevealed}
				onToggleTiming={(checked) => {
					vm.timingIllustrations = checked;
					if (checked) vm.selectedImageId = null;
				}}
				onOpenLightbox={openPreviewLightbox}
				onStartListening={startListening}
				onStartBroadcast={hostStartBroadcast}
				onSelectImage={selectImage}
			/>

			{#if mobileDrawerTab}
				<BottomDrawer
					open={mobileDrawerOpen}
					onAnimationEnd={handleMobileDrawerAnimationEnd}
					leading={mobileChaptersOpen ? mobileDrawerBack : undefined}
					title={mobileDrawerTab === 'program' && mobileChaptersOpen
						? strings.broadcasts.programDialogTitle
						: mobileDrawerTab === 'illustrations'
							? strings.broadcasts.tabIllustrations
							: mobileDrawerTab === 'program'
								? strings.broadcasts.tabProgram
								: mobileDrawerTab === 'info'
									? strings.broadcasts.tabInfo
									: strings.broadcasts.tabBookmarks}
					description={mobileDrawerTab === 'program' && mobileChaptersOpen
						? strings.broadcasts.programDialogDescription
						: undefined}
					onCloseRequest={closeMobileTabDrawer}
					onResizeClose={closeMobileTabDrawer}
				>
					{#if mobileDrawerTab === 'illustrations'}
						<BroadcastIllustrationGrid
							layout="mobile"
							images={vm.programImages}
							timingIllustrations={vm.timingIllustrations}
							isRevealed={isIllustrationRevealed}
							onToggleTiming={(checked) => {
								vm.timingIllustrations = checked;
								if (checked) vm.selectedImageId = null;
							}}
							onSelect={(id) => {
								selectImage(id);
								openPreviewLightbox();
							}}
						/>
					{:else}
						<div class="relative grid min-w-0">
							{#key mobileChaptersOpen}
								<div
									class="col-start-1 row-start-1 min-w-0"
									in:fly={{
										x: mobileChaptersDirection > 0 ? '100%' : '-100%',
										duration: 220,
										opacity: 1
									}}
									out:mobileChapterFlyOut
								>
									{#if mobileDrawerTab === 'program' && mobileChaptersOpen}
										<div class="flex flex-col gap-3">
											{#if mobileChaptersError}
												<p
													role="alert"
													class="rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive"
												>
													{mobileChaptersError}
												</p>
											{/if}
											<BroadcastChapterPickerContent
												bind:this={mobileChapterPickerRef}
												library={data.hostLibrary ?? []}
												remaining={mobileChaptersRemaining}
												mode="edit"
												initialSelectedIds={broadcast.items.map((item) => item.chapterId)}
												disabledChapterIds={mobileProgramLockedChapterIds}
												chapterProgressById={mobileProgramChapterProgressById}
												currentChapterId={mobileProgramCurrentChapterId}
												onSelectionChange={(count) => (mobileChapterPickerCount = count)}
												onAdd={(ids) => void applyMobileChapterSelection(ids)}
											/>
											<Button
												type="button"
												class="w-full justify-center"
												disabled={mobileChapterPickerCount === 0 || mobileChaptersApplying}
												onclick={() => mobileChapterPickerRef?.confirm()}
											>
												{#if mobileChapterPickerCount > 0}
													{strings.broadcasts.pickAction}
													{mobileChapterPickerCount}
													{pluralRu(
														mobileChapterPickerCount,
														...strings.broadcasts.programChapterForms
													)}
												{:else}
													{strings.broadcasts.pickAction}
												{/if}
											</Button>
										</div>
									{:else}
										<BroadcastDetailSidebar
											{vm}
											{data}
											{requestEndBroadcast}
											onEditProgram={openMobileChapters}
											drawerMode
											mobileTabOverride={mobileDrawerTab}
										/>
									{/if}
								</div>
							{/key}
						</div>
					{/if}
				</BottomDrawer>
			{:else}
				<BroadcastDetailSidebar {vm} {data} {requestEndBroadcast} onEditProgram={openProgramEdit} />
			{/if}
		</div>
	{/if}
	{#if lightboxMedia}<ImageLightbox
			bind:open={vm.isLightboxOpen}
			src={lightboxMedia.src}
			alt={lightboxMedia.alt}
			caption={lightboxMedia.caption}
		/>{/if}
	<ConfirmModal
		open={endBroadcastConfirmOpen}
		title={strings.broadcasts.endBroadcastConfirmTitle}
		description={strings.broadcasts.endBroadcastConfirmDesc}
		confirmLabel={strings.broadcasts.endBroadcastConfirmLabel}
		destructive={true}
		confirming={endingBroadcast}
		onConfirm={() => void confirmEndBroadcast()}
		onCancel={cancelEndBroadcast}
	/>
	<BookmarkEditorModal
		bind:open={vm.bookmarkEditOpen}
		mode="edit"
		target={bookmarkEditTarget}
		saving={bookmarkBusy}
		saved={false}
		onSave={saveBookmarkEdit}
		onClose={() => {
			vm.bookmarkEditOpen = false;
			vm.editingBookmarkId = null;
		}}
	/>
</div>

<style>
	/*
	 * The broadcast shell must fit between the sticky mobile header and the
	 * in-flow GlobalPlayer. Both add safe-area padding on iOS:
	 *   header   = py-3 + 36px controls + 1px border + safe-area-inset-top;
	 *   player   = 48px cover + py-2 + safe-area-inset-bottom (+1px border
	 *              top/bottom from md up, where the mini-bar is still forced
	 *              by the media query below).
	 * Hard-coded heights that ignored the insets pushed the composer behind the
	 * player / home indicator.
	 * Custom properties keep the variants (live/replay/expanded/player) and
	 * breakpoints in one place.
	 */
	.broadcast-shell {
		--broadcast-safe-top: env(safe-area-inset-top, 0px);
		--broadcast-safe-bottom: env(safe-area-inset-bottom, 0px);
		--broadcast-header-height: calc(4.3125rem + var(--broadcast-safe-top));
		--broadcast-breadcrumb-height: 3.5625rem;
		--broadcast-mobile-player-height: calc(4rem + var(--broadcast-safe-bottom));
		--broadcast-desktop-player-height: 3.625rem;
		--broadcast-chrome-top: calc(
			var(--broadcast-header-height) + var(--broadcast-breadcrumb-height)
		);
		--broadcast-chrome-bottom: 0px;
		--broadcast-safe-top-padding: 0px;
		--broadcast-safe-bottom-padding: 0px;
		/* Extra top offset for absolute controls (mobile tabs, collapsed bar). */
		--broadcast-top-offset: 0px;

		height: calc(
			var(--app-height, 100dvh) - var(--broadcast-chrome-top) - var(--broadcast-chrome-bottom)
		);
		padding-top: var(--broadcast-safe-top-padding);
		padding-bottom: var(--broadcast-safe-bottom-padding);
	}

	/*
	 * Expanded hides AppNavigation in +layout.svelte, so the mobile header is
	 * no longer in flow. Reserve the top inset inside the shell and move the
	 * absolutely positioned tabs below the notch.
	 */
	.broadcast-shell.is-expanded {
		--broadcast-chrome-top: 0px;
		--broadcast-safe-top-padding: var(--broadcast-safe-top);
		--broadcast-top-offset: var(--broadcast-safe-top);
	}

	/* Below lg the header is visible and the mini player is in normal flow. */
	@media (max-width: 63.999rem) {
		.broadcast-shell.has-player {
			--broadcast-chrome-bottom: var(--broadcast-mobile-player-height);
		}
	}

	/* md..lg: the mini-bar is still forced on the broadcast page and has a border. */
	@media (min-width: 48rem) and (max-width: 63.999rem) {
		.broadcast-shell {
			--broadcast-mobile-player-height: calc(4rem + 2px + var(--broadcast-safe-bottom));
		}
	}

	/* From lg the sidebar replaces the header and the desktop player is in flow. */
	@media (min-width: 64rem) {
		.broadcast-shell {
			/* The app breadcrumb row stays above the shell on desktop too. */
			--broadcast-chrome-top: calc(2.5rem + 1px + var(--broadcast-safe-top));
			--broadcast-safe-top-padding: var(--broadcast-safe-top);
			--broadcast-top-offset: var(--broadcast-safe-top);
		}
		.broadcast-shell.has-player {
			--broadcast-chrome-bottom: var(--broadcast-desktop-player-height);
		}
	}

	/* No in-flow player: keep composer / bottom panels above the home indicator. */
	.broadcast-shell:not(.has-player) {
		--broadcast-safe-bottom-padding: var(--broadcast-safe-bottom);
	}

	/*
	 * Small landscape: the player rule below makes GlobalPlayer fixed over the
	 * stage, so it no longer occupies flow height. The chat column still needs
	 * the bottom inset reserved inside the shell.
	 */
	@media (max-width: 63.999rem) and (orientation: landscape) {
		.broadcast-shell.has-player {
			/* The player is fixed in landscape, so its height is still chrome that
			 * the flex columns must not extend beneath. Keep this derived from the
			 * same mobile-player variable so it stays correct on safe-area devices. */
			--broadcast-chrome-bottom: calc(var(--broadcast-mobile-player-height) + 0.625rem);
			--broadcast-safe-bottom-padding: var(--broadcast-safe-bottom);
		}
	}

	@media (orientation: landscape) and (max-width: 1023px) {
		:global(body.broadcast-page) :global(.global-audio-player) {
			position: fixed;
			left: 0.5rem;
			bottom: 0.5rem;
			width: calc(52% - 1rem);
			z-index: 70;
			border: 1px solid var(--border);
			border-radius: 0.75rem;
			/* The top program bar is centered on the player's top edge. Clipping
			 * here cuts its 12px markers/cursor and range in half on mobile
			 * landscape (the desktop in-flow player only clips horizontally). */
			overflow: visible;
		}
	}

	@media (max-width: 1023px) {
		:global(body.broadcast-page) :global(.global-audio-player .player-desktop) {
			display: none !important;
		}
		:global(body.broadcast-page) :global(.global-audio-player .player-mobile) {
			display: block !important;
		}
	}

	@media (orientation: landscape) and (max-width: 1023px) {
		:global(body.broadcast-page.broadcast-chat-collapsed) :global(.global-audio-player) {
			width: calc(100% - 1rem);
		}
	}
</style>
