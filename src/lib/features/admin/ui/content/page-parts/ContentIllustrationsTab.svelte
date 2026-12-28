<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { deserialize } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { tick } from 'svelte';
	import { Image as ImageIcon, ImagePlus, Loader2, Upload } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { isFileDragEvent as isFileDrag } from '$lib/shared/lib/device';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import ChapterTimelineStudio from '../ChapterTimelineStudio.svelte';
	import R2FilePicker from '../R2FilePicker.svelte';
	import type {
		AdminAudioVersion,
		AdminChapterMoment,
		AdminChapterOption,
		AdminIllustration,
		AdminVolume
	} from '../types';
	import {
		ILLUSTRATION_UPLOAD_LIMIT,
		applyIllustrationDrop,
		buildIllustrationTimings,
		draggableIllustrations,
		illustrationDropIndex,
		isIllustrationImageFile,
		orderIllustrations,
		type IllustrationSubTab,
		type IllustrationTimingInfo
	} from './content-page';
	import ContentIllustrationCard from './ContentIllustrationCard.svelte';

	let {
		volume,
		bookId,
		illustrations,
		chapterIllustrationTimings,
		chapterOptions,
		audioVersions,
		allVolumeTracks,
		chapterMoments,
		pagination,
		subTab = $bindable('gallery'),
		bulkPickerOpen = $bindable(false),
		bulkSaving = $bindable(false),
		onPageChange,
		onEdit,
		onDeleted,
		onOpenMedia
	}: {
		volume: AdminVolume;
		bookId: string | null;
		illustrations: AdminIllustration[];
		chapterIllustrationTimings: Array<{
			chapterId: string;
			illustrationId: string;
			showAtSeconds: number;
		}>;
		chapterOptions: AdminChapterOption[];
		audioVersions: AdminAudioVersion[];
		allVolumeTracks: Array<{
			id: string;
			chapterId: string;
			versionId: string;
			title: string;
			audioUrl: string;
			durationSeconds: number;
		}>;
		chapterMoments: AdminChapterMoment[];
		pagination: { page: number; pageSize: number; total: number };
		subTab?: IllustrationSubTab;
		bulkPickerOpen?: boolean;
		bulkSaving?: boolean;
		onPageChange: (page: number) => void;
		onEdit: (illustration: AdminIllustration) => void;
		onDeleted: (illustrationId: string) => void;
		onOpenMedia: (illustration: AdminIllustration) => void;
	} = $props();

	let dragId = $state<string | null>(null);
	let dropIndex = $state<number | null>(null);
	let orderPayload = $state('[]');
	let reorderForm = $state<HTMLFormElement | null>(null);
	let grid = $state<HTMLDivElement | null>(null);
	let fileDragActive = $state(false);
	let fileDragDepth = 0;

	const illustrationTimingsById = $derived.by(() =>
		buildIllustrationTimings(chapterOptions, chapterIllustrationTimings)
	);
	const orderedIllustrations = $derived(orderIllustrations(illustrations, illustrationTimingsById));
	const draggable = $derived(draggableIllustrations(orderedIllustrations, illustrationTimingsById));

	function startIllustrationDrag(event: DragEvent, illustration: AdminIllustration) {
		if (illustrationTimingsById.has(illustration.id)) return;
		dragId = illustration.id;
		dropIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', illustration.id);
		}
	}

	function endIllustrationDrag() {
		dragId = null;
		dropIndex = null;
	}

	/**
	 * Index in the movable list where the card would land, based on the pointer
	 * position. Works for any distance: a card can be dropped onto any other
	 * card, into the gaps between cards, or over a fixed (timed) card.
	 */
	function illustrationDropIndexAt(clientX: number, clientY: number): number {
		const ids = draggable.map((illustration) => illustration.id);
		const cards = grid
			? [...grid.querySelectorAll<HTMLElement>('[data-illustration-id][data-movable="true"]')].map(
					(element) => ({
						id: element.dataset.illustrationId ?? '',
						rect: element.getBoundingClientRect()
					})
				)
			: [];
		const hit = document
			.elementFromPoint(clientX, clientY)
			?.closest<HTMLElement>('[data-illustration-id][data-movable="true"]');
		const hitId = hit && grid?.contains(hit) ? (hit.dataset.illustrationId ?? null) : null;
		return illustrationDropIndex(ids, cards, clientX, clientY, hitId);
	}

	function handleIllustrationDragOver(event: DragEvent) {
		if (!dragId || isFileDrag(event)) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		dropIndex = illustrationDropIndexAt(event.clientX, event.clientY);
	}

	async function submitIllustrationOrder(ids: string[]) {
		orderPayload = JSON.stringify(ids);
		await tick();
		reorderForm?.requestSubmit();
	}

	async function handleIllustrationDrop(event: DragEvent) {
		if (isFileDrag(event)) return;
		event.preventDefault();
		const sourceId = dragId;
		const insertAt = illustrationDropIndexAt(event.clientX, event.clientY);
		endIllustrationDrag();
		if (!sourceId) return;
		const ids = draggable.map((illustration) => illustration.id);
		const next = applyIllustrationDrop(ids, sourceId, insertAt);
		if (!next) return;
		await submitIllustrationOrder(next);
	}

	function resetIllustrationFileDrag() {
		fileDragDepth = 0;
		fileDragActive = false;
	}

	function handleIllustrationFileDragEnter(event: DragEvent) {
		if (!isFileDrag(event)) return;
		event.preventDefault();
		fileDragDepth += 1;
		fileDragActive = true;
	}

	function handleIllustrationFileDragOver(event: DragEvent) {
		if (!isFileDrag(event)) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
		fileDragActive = true;
	}

	function handleIllustrationFileDragLeave() {
		if (!fileDragActive) return;
		fileDragDepth = Math.max(0, fileDragDepth - 1);
		if (fileDragDepth === 0) fileDragActive = false;
	}

	function handleIllustrationFileDrop(event: DragEvent) {
		if (!isFileDrag(event)) return;
		event.preventDefault();
		const files = Array.from(event.dataTransfer?.files ?? []);
		resetIllustrationFileDrag();
		if (files.length) void uploadIllustrationImageFiles(files);
	}

	async function bulkCreateIllustrations(
		items: Array<{ url: string; caption?: string }>,
		volumeId: string | null | undefined = volume.id
	) {
		if (!items.length || !volumeId) return false;
		bulkSaving = true;
		try {
			const body = new URLSearchParams({
				volumeId,
				items: JSON.stringify(items)
			});
			const res = await fetch('?/illustrationBulkSave', {
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body
			});
			const result = deserialize(await res.text());
			if (!res.ok || result.type === 'failure' || result.type === 'error') {
				const errMsg =
					result.type === 'failure'
						? (result.data as { error?: string } | undefined)?.error
						: undefined;
				adminToast.error(errMsg ?? adminStrings.contentBulkAddIllError);
				return false;
			}
			const count =
				result.type === 'success'
					? ((result.data as { count?: number } | undefined)?.count ?? items.length)
					: items.length;
			adminToast.success(adminStrings.contentBulkAddedIllPrefix + count);
			await invalidateAll();
			return true;
		} catch {
			adminToast.error(adminStrings.contentBulkAddIllError);
			return false;
		} finally {
			bulkSaving = false;
		}
	}

	async function handleBulkIllustrationPick(files: Array<{ url: string }>) {
		if (files.length) await bulkCreateIllustrations(files.map((file) => ({ url: file.url })));
	}

	/**
	 * Uploads files through the same R2 API used by the import modal and pasted
	 * images, then appends them to the volume with the bulk-save action.
	 */
	async function uploadIllustrationImageFiles(files: File[]) {
		if (!files.length || bulkSaving) return;
		const images = files.filter(isIllustrationImageFile);
		if (!images.length) {
			adminToast.error(adminStrings.contentIllustrationDropOnlyImages);
			return;
		}
		const accepted = images.slice(0, ILLUSTRATION_UPLOAD_LIMIT);
		if (images.length > accepted.length) {
			adminToast.error(adminStrings.contentIllustrationDropLimit(ILLUSTRATION_UPLOAD_LIMIT));
		}
		bulkSaving = true;
		let reportedError = false;
		try {
			const uploaded: Array<{ url: string }> = [];
			for (const file of accepted) {
				const form = new FormData();
				form.set('type', 'image');
				form.set('folder', 'illustrations');
				if (bookId) form.set('bookId', bookId);
				form.set('volumeId', volume.id);
				form.set('file', file);
				const res = await fetch('/api/admin/r2/files', { method: 'POST', body: form });
				const payload = await res.json().catch(() => null);
				if (!res.ok || !payload?.file?.url) {
					if (!reportedError) {
						adminToast.error(payload?.message ?? adminStrings.contentUploadImageError);
						reportedError = true;
					}
					continue;
				}
				uploaded.push({ url: payload.file.url });
			}
			if (uploaded.length) await bulkCreateIllustrations(uploaded, volume.id);
		} catch {
			if (!reportedError) adminToast.error(adminStrings.contentUploadImageError);
		} finally {
			bulkSaving = false;
		}
	}

	async function handleIllustrationPaste(event: ClipboardEvent) {
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, [contenteditable="true"]')) return;
		const imageFiles: File[] = [];
		for (const item of Array.from(event.clipboardData?.items ?? [])) {
			if (item.kind !== 'file' || !item.type.startsWith('image/')) continue;
			const file = item.getAsFile();
			if (file) imageFiles.push(file);
		}
		if (!imageFiles.length) return;
		event.preventDefault();
		await uploadIllustrationImageFiles(imageFiles);
	}

	$effect(() => {
		if (typeof window === 'undefined') return;
		const onPaste = (event: ClipboardEvent) => void handleIllustrationPaste(event);
		window.addEventListener('paste', onPaste);
		return () => window.removeEventListener('paste', onPaste);
	});

	const moveEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				const failure = result.data as { error?: string } | undefined;
				adminToast.error(failure?.error ?? adminStrings.contentReorderError);
			} else if (result.type === 'error') {
				adminToast.error(adminStrings.contentReorderServerError);
			}
			await preserveScroll(() => update({ reset: false }));
		};
	};
</script>

<Card class="border-border/50">
	<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
		<div class="space-y-2">
			<div>
				<CardTitle class="flex items-center gap-2 text-base">
					<ImageIcon class="h-4 w-4 text-primary" />
					{adminStrings.contentIllustrationsLabel}
				</CardTitle>
				<CardDescription class="mt-1 text-xs">
					{adminStrings.contentIllustrationsHelp}
				</CardDescription>
			</div>
			<div class="inline-flex rounded-lg bg-muted p-0.5">
				<Button
					type="button"
					size="sm"
					variant={subTab === 'gallery' ? 'default' : 'ghost'}
					class="h-7 text-xs"
					onclick={() => (subTab = 'gallery')}
				>
					Галерея тома
				</Button>
				<Button
					type="button"
					size="sm"
					variant={subTab === 'timeline' ? 'default' : 'ghost'}
					class="h-7 text-xs"
					onclick={() => (subTab = 'timeline')}
				>
					Таймлайн главы ({chapterMoments.length})
				</Button>
			</div>
		</div>
		{#if subTab === 'gallery'}
			<div class="flex flex-wrap items-center justify-end gap-2">
				{#if bulkSaving}
					<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
						<Loader2 class="h-3 w-3 animate-spin" />
						{adminStrings.contentIllustrationUploading}
					</span>
				{:else}
					<p class="text-xs text-muted-foreground">
						{adminStrings.contentIllustrationDropHintSmall}
					</p>
				{/if}
				<Button
					size="sm"
					class="gap-1.5"
					loading={bulkSaving}
					disabled={bulkSaving}
					onclick={() => (bulkPickerOpen = true)}
				>
					<Upload class="h-3.5 w-3.5" />
					{adminStrings.contentImportR2Btn}
				</Button>
			</div>
		{/if}
	</CardHeader>
	<CardContent>
		{#if subTab === 'timeline'}
			<ChapterTimelineStudio
				chapters={chapterOptions}
				volumeTracks={allVolumeTracks}
				{audioVersions}
				{illustrations}
				moments={chapterMoments}
				onToast={(kind, text) =>
					kind === 'error' ? adminToast.error(text) : adminToast.success(text)}
			/>
		{:else}
			<form
				bind:this={reorderForm}
				method="POST"
				action="?/illustrationReorder"
				use:enhance={moveEnhance}
				class="hidden"
			>
				<input type="hidden" name="volumeId" value={volume.id} />
				<input type="hidden" name="order" value={orderPayload} />
			</form>
			<div
				class="relative rounded-lg transition {fileDragActive
					? 'ring-2 ring-primary ring-offset-2'
					: ''}"
				role="region"
				aria-label={adminStrings.contentIllustrationDropAria}
				ondragenter={handleIllustrationFileDragEnter}
				ondragover={handleIllustrationFileDragOver}
				ondragleave={handleIllustrationFileDragLeave}
				ondrop={handleIllustrationFileDrop}
			>
				{#if fileDragActive}
					<div
						class="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-primary bg-background/85 p-6 text-center backdrop-blur-sm"
					>
						<ImagePlus class="h-6 w-6 text-primary" />
						<p class="text-sm font-medium">
							{adminStrings.contentIllustrationDropActive}
						</p>
						<p class="text-xs text-muted-foreground">
							{adminStrings.contentIllustrationDropFormats}
						</p>
					</div>
				{/if}
				{#if illustrations.length === 0}
					<div class="flex flex-col items-center gap-1 py-12 text-center">
						<ImageIcon class="h-8 w-8 text-muted-foreground" />
						<p class="text-sm font-medium">{adminStrings.contentNoIllustrationsYet}</p>
						<p class="text-xs text-muted-foreground">
							{adminStrings.contentNoIllustrationsHint}
						</p>
						<Button
							size="sm"
							class="mt-2 gap-1.5"
							loading={bulkSaving}
							disabled={bulkSaving}
							onclick={() => (bulkPickerOpen = true)}
						>
							<Upload class="h-4 w-4" />
							{adminStrings.contentImportR2Btn}
						</Button>
					</div>
				{:else}
					<div
						bind:this={grid}
						class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"
						role="list"
						ondragover={handleIllustrationDragOver}
						ondrop={(event) => void handleIllustrationDrop(event)}
					>
						{#each orderedIllustrations as illustration (illustration.id)}
							{@const timing: IllustrationTimingInfo | undefined =
								illustrationTimingsById.get(illustration.id)}
							<ContentIllustrationCard
								{illustration}
								{timing}
								dragging={dragId === illustration.id}
								dropBefore={!timing &&
									dropIndex === draggable.findIndex((item) => item.id === illustration.id)}
								onEdit={() => onEdit(illustration)}
								onDeleted={() => onDeleted(illustration.id)}
								onOpen={() => onOpenMedia(illustration)}
								onError={(message) => adminToast.error(message)}
								onDragStart={(event) => startIllustrationDrag(event, illustration)}
								onDragEnd={endIllustrationDrag}
							/>
						{/each}
					</div>
					{#if pagination.total > pagination.pageSize}
						<div class="mt-4 border-t border-border/50 pt-2">
							<PaginationBar
								totalItems={pagination.total}
								page={pagination.page}
								pageSize={pagination.pageSize}
								{onPageChange}
							/>
						</div>
					{/if}
				{/if}
			</div>
		{/if}
	</CardContent>
</Card>

<R2FilePicker
	bind:open={bulkPickerOpen}
	type="image"
	multiple
	defaultFolder="illustrations"
	{bookId}
	volumeId={volume.id}
	onSelect={() => {}}
	onSelectMany={handleBulkIllustrationPick}
/>
