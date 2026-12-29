<script lang="ts">
	import { GripVertical, Pencil } from '@lucide/svelte';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { Button } from '$lib/shared/ui/button';
	import ConfirmDeleteForm from '../../ConfirmDeleteForm.svelte';
	import type { AdminIllustration } from '../types';
	import type { IllustrationTimingInfo } from './content-page';

	let {
		illustration,
		timing,
		dragging,
		dropBefore,
		onEdit,
		onDeleted,
		onOpen,
		onError,
		onDragStart,
		onDragEnd
	}: {
		illustration: AdminIllustration;
		timing: IllustrationTimingInfo | undefined;
		dragging: boolean;
		dropBefore: boolean;
		onEdit: () => void;
		onDeleted: () => void;
		onOpen: () => void;
		onError: (message: string) => void;
		onDragStart: (event: DragEvent) => void;
		onDragEnd: () => void;
	} = $props();

	function openOnKey(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			onOpen();
		}
	}
</script>

<div
	role="listitem"
	aria-label={illustration.caption || adminStrings.contentIllustrationFallback}
	data-illustration-id={illustration.id}
	data-movable={timing ? 'false' : 'true'}
	class="overflow-hidden rounded-lg border border-border/50 transition {timing
		? 'border-primary/20'
		: 'cursor-grab active:cursor-grabbing'} {dragging ? 'opacity-50' : ''} {dropBefore
		? 'ring-2 ring-primary ring-offset-2'
		: ''}"
	draggable={!timing}
	ondragstart={onDragStart}
	ondragend={onDragEnd}
>
	<div class="flex items-center justify-between gap-2 px-2 pt-2">
		{#if !timing}
			<!-- A <button> never starts a native HTML5 drag in Chrome, so the
			grip is a plain element; keyboard users set the order in the dialog. -->
			<span
				class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
				draggable="true"
				title={adminStrings.contentDragActionTitle}
				aria-hidden="true"
				ondragstart={onDragStart}
				ondragend={onDragEnd}
			>
				<GripVertical class="h-3.5 w-3.5" />
			</span>
		{:else}
			<span class="text-xs text-muted-foreground">{adminStrings.contentAutoByTiming}</span>
		{/if}
		<span class="font-mono text-[10px] text-muted-foreground">№ {illustration.sortOrder}</span>
	</div>
	<!-- role=button instead of <button>: form controls swallow the native
	drag, and the card image is the largest grab area. -->
	<div
		role="button"
		tabindex="0"
		class="block aspect-4/3 w-full cursor-pointer bg-muted"
		aria-label={adminStrings.contentOpenIllustrationAriaPrefix + (illustration.caption ?? '')}
		onclick={onOpen}
		onkeydown={openOnKey}
	>
		<BlurhashImage
			src={illustration.imageUrl}
			alt={illustration.caption ?? adminStrings.contentIllustrationFallback}
			class="h-full w-full object-cover"
			loading="lazy"
			blurhash={illustration.blurhash}
		/>
	</div>
	<div class="space-y-1.5 p-2">
		<p class="truncate text-xs font-medium">
			{illustration.caption || adminStrings.contentNoCaption}
		</p>
		{#if timing}
			<p class="truncate text-[10px] text-primary" title={timing.chapterTitle}>
				{adminStrings.timingEditorChapterPrefix}{timing.chapterNumber} · {formatDuration(
					timing.showAtSeconds
				)}
			</p>
			<p class="text-xs text-muted-foreground">
				{adminStrings.contentAutoByTiming}
			</p>
		{:else}
			<p class="flex items-center gap-1 text-xs text-muted-foreground">
				<GripVertical class="h-3 w-3" />
				{adminStrings.contentNoTimecodeDrag}
			</p>
		{/if}
		<div class="flex items-center justify-end gap-0.5">
			<Button
				size="icon-xs"
				variant="ghost"
				title={strings.common.edit}
				aria-label={adminStrings.contentEditIllustrationAria}
				onclick={onEdit}
			>
				<Pencil class="h-3 w-3" />
			</Button>
			<ConfirmDeleteForm
				id={illustration.id}
				action="?/illustrationDelete"
				title={adminStrings.contentDeleteIllustrationTitle}
				description={adminStrings.contentDeleteIllustrationDesc}
				{onDeleted}
				{onError}
			/>
		</div>
	</div>
</div>
