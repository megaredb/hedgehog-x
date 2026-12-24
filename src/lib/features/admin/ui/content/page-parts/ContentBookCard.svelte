<script lang="ts">
	import { BookOpen, ExternalLink, GripVertical, Pencil } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/utils';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import ConfirmDeleteForm from '../../ConfirmDeleteForm.svelte';
	import type { AdminBook } from '../types';
	import { contentStatusLabel, contentStatusVariant } from './content-page';

	let {
		book,
		selected,
		dragging,
		onSelect,
		onEdit,
		onOpenCover,
		onDeleted,
		onError,
		onDragStart,
		onDragOver,
		onDrop,
		onDragEnd
	}: {
		book: AdminBook;
		selected: boolean;
		dragging: boolean;
		onSelect: () => void;
		onEdit: () => void;
		onOpenCover: () => void;
		onDeleted: () => void;
		onError: (message: string) => void;
		onDragStart: (event: DragEvent) => void;
		onDragOver: (event: DragEvent) => void;
		onDrop: (event: DragEvent) => void;
		onDragEnd: () => void;
	} = $props();
</script>

<div
	role="listitem"
	data-book-id={book.id}
	aria-label={adminStrings.contentBookDragPrefix + book.title + adminStrings.contentBookDragSuffix}
	draggable="true"
	title={adminStrings.contentDragTitle}
	ondragstart={onDragStart}
	ondragover={onDragOver}
	ondrop={onDrop}
	ondragend={onDragEnd}
	class={cn(
		'w-57.5 shrink-0 cursor-grab rounded-xl border bg-card p-2.5 transition active:cursor-grabbing',
		selected
			? 'border-primary shadow-sm ring-1 ring-primary/25'
			: 'border-border/50 hover:border-primary/30',
		dragging && 'opacity-50'
	)}
>
	<div class="relative flex w-full items-start gap-2.5">
		<button
			type="button"
			class="absolute inset-0 z-0 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			aria-label={adminStrings.contentSelectBookAria(book.title)}
			onclick={onSelect}
		></button>
		{#if book.coverUrl}
			<button
				type="button"
				title={adminStrings.contentOpenCoverTitle}
				class="relative z-10 block h-16 w-11 shrink-0 cursor-zoom-in overflow-hidden rounded border border-border/40 bg-muted"
				onclick={onOpenCover}
			>
				<BlurhashImage
					src={book.coverUrl}
					alt={book.title}
					class="h-full w-full object-cover"
					blurhash={book.blurhash}
				/>
			</button>
		{:else}
			<div
				class="pointer-events-none relative z-10 flex h-16 w-11 shrink-0 items-center justify-center overflow-hidden rounded border border-border/40 bg-muted"
			>
				<BookOpen class="h-4 w-4 text-muted-foreground" />
			</div>
		{/if}
		<div class="pointer-events-none relative z-10 min-w-0 flex-1">
			<div class="min-w-0 flex-1">
				<span class="line-clamp-2 text-sm leading-tight font-semibold">{book.title}</span>
				<p class="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
					{book.id}
				</p>
				<div class="mt-1 flex flex-wrap gap-1">
					<Badge variant={contentStatusVariant(book.status)} class="text-xs">
						{contentStatusLabel(book.status)}
					</Badge>
					<Badge variant="outline" class="text-xs">
						{adminStrings.contentVolumesCountPrefix}{book.volumeCount}
					</Badge>
					{#if book.homeVideoUrl || book.homeImageUrl}
						<Badge variant="secondary" class="text-xs">
							{adminStrings.contentHomeBadge}
						</Badge>
					{/if}
				</div>
			</div>
		</div>
	</div>
	<div class="mt-2 flex items-center justify-between border-t border-border/40 pt-1">
		<span class="flex items-center gap-1 text-[10px] text-muted-foreground">
			<GripVertical class="h-3 w-3" />
			{book.themeColor ? '#' + book.themeColor : adminStrings.contentNoTheme}
		</span>
		<div class="flex items-center gap-0.5">
			<Button
				size="icon-xs"
				variant="ghost"
				href={resolve(`/books/${book.id}` as '/')}
				target="_blank"
				rel="noreferrer"
				title={adminStrings.contentOpenBookOnSiteTitle}
				aria-label={adminStrings.contentOpenBookOnSiteAriaPrefix +
					book.title +
					adminStrings.contentOpenBookOnSiteAriaSuffix}
			>
				<ExternalLink class="h-3 w-3" />
			</Button>
			<Button
				size="icon-xs"
				variant="ghost"
				title={adminStrings.bookEditTitle}
				aria-label={adminStrings.contentEditBookAriaPrefix + book.title}
				onclick={onEdit}
			>
				<Pencil class="h-3 w-3" />
			</Button>
			<ConfirmDeleteForm
				id={book.id}
				action="?/bookDelete"
				title={`${strings.common.delete} «${book.title}»?`}
				description={adminStrings.contentDeleteBookConfirmDesc}
				requireConfirmation
				confirmationDescription={adminStrings.contentDeleteBookModalDesc}
				{onDeleted}
				{onError}
			/>
		</div>
	</div>
</div>
