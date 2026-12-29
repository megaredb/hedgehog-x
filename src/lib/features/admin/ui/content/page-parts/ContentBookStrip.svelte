<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { tick } from 'svelte';
	import { BookOpen, Plus } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import type { AdminBook } from '../types';
	import { moveBookOrder, scrollSelectedIntoView } from './content-page';
	import ContentBookCard from './ContentBookCard.svelte';

	let {
		books,
		selectedBookId,
		onSelect,
		onEdit,
		onOpenCover,
		onNew,
		onBookDeleted
	}: {
		books: AdminBook[];
		selectedBookId: string | null;
		onSelect: (bookId: string) => void;
		onEdit: (book: AdminBook) => void;
		onOpenCover: (book: AdminBook) => void;
		onNew: () => void;
		onBookDeleted: (bookId: string, wasSelected: boolean) => void;
	} = $props();

	let reorderForm = $state<HTMLFormElement | null>(null);
	let pendingBookOrder = $state('');
	let draggedBookId = $state<string | null>(null);
	let bookScroller = $state<HTMLDivElement | null>(null);

	const reorderEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'failure') {
				const failure = result.data as { error?: string } | undefined;
				adminToast.error(failure?.error ?? adminStrings.contentBookOrderSaveError);
			} else if (result.type === 'error') {
				adminToast.error(adminStrings.contentBookOrderServerError);
			} else {
				adminToast.success(adminStrings.contentBookOrderSaved);
			}
			pendingBookOrder = '';
			await update({ reset: false });
		};
	};

	function startBookDrag(event: DragEvent, bookId: string) {
		draggedBookId = bookId;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', bookId);
		}
	}

	function allowBookDrop(event: DragEvent) {
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
	}

	async function dropBook(event: DragEvent, targetId: string) {
		event.preventDefault();
		const sourceId = draggedBookId ?? event.dataTransfer?.getData('text/plain') ?? '';
		draggedBookId = null;
		if (!sourceId || sourceId === targetId) return;
		const ids = moveBookOrder(
			books.map((book) => book.id),
			sourceId,
			targetId
		);
		if (!ids) return;
		pendingBookOrder = ids.join(',');
		// Let Svelte flush the hidden input value before submitting the form.
		await tick();
		reorderForm?.requestSubmit();
	}

	function endBookDrag() {
		draggedBookId = null;
	}

	$effect(() => {
		// Depend on the id, not the object: invalidateAll returns new objects and
		// used to re-run this scroll on every autosave.
		scrollSelectedIntoView(bookScroller, 'data-book-id', selectedBookId ?? undefined);
	});
</script>

<form
	bind:this={reorderForm}
	method="POST"
	action="?/booksReorder"
	use:enhance={reorderEnhance}
	class="hidden"
>
	<input type="hidden" name="order" value={pendingBookOrder} />
</form>
<section class="space-y-2">
	<div class="flex items-center justify-between gap-2">
		<h2 class="flex items-center gap-2 text-sm font-semibold">
			<BookOpen class="h-4 w-4 text-primary" />
			{adminStrings.contentBooksLabel}
			<span class="font-mono text-xs text-muted-foreground">({books.length})</span>
		</h2>
	</div>
	<div
		bind:this={bookScroller}
		class="flex gap-2.5 overflow-x-auto pb-1"
		role="list"
		aria-label={adminStrings.contentBooksLabel}
	>
		{#each books as book (book.id)}
			{@const selected = selectedBookId === book.id}
			<ContentBookCard
				{book}
				{selected}
				dragging={draggedBookId === book.id}
				onSelect={() => onSelect(book.id)}
				onEdit={() => onEdit(book)}
				onOpenCover={() => onOpenCover(book)}
				onDeleted={() => onBookDeleted(book.id, selected)}
				onError={(message) => adminToast.error(message)}
				onDragStart={(event) => startBookDrag(event, book.id)}
				onDragOver={allowBookDrop}
				onDrop={(event) => void dropBook(event, book.id)}
				onDragEnd={endBookDrag}
			/>
		{/each}
		<div role="listitem" class="flex shrink-0">
			<button
				type="button"
				class="flex w-35 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border/70 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
				onclick={onNew}
			>
				<Plus class="h-4 w-4" />
				{adminStrings.bookNewTitle}
			</button>
		</div>
	</div>
</section>
