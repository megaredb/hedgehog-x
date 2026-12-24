<script lang="ts">
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';
	import type { AdminBook } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';
	import ContentStatusSelect from './ContentStatusSelect.svelte';

	interface Props {
		book?: AdminBook | null;
		editing: boolean;
	}

	let { book = null, editing }: Props = $props();
</script>

{#if !editing}
	<div class="space-y-1.5">
		<Label for="book-dialog-id" class="text-xs">{adminStrings.bookIdLabel}</Label>
		<Input
			id="book-dialog-id"
			name="id"
			placeholder={adminStrings.bookIdPlaceholder}
			class="font-mono text-xs"
		/>
	</div>
{/if}

<div class="space-y-1.5">
	<Label for="book-dialog-title" class="text-xs">{adminStrings.bookTitleLabel}</Label>
	<Input
		id="book-dialog-title"
		name="title"
		defaultValue={book?.title ?? ''}
		required
		maxlength={255}
		placeholder={adminStrings.bookTitlePlaceholder}
	/>
</div>

<div class="grid grid-cols-2 gap-3">
	<ContentStatusSelect id="book-dialog-status" value={book?.status ?? 'ongoing'} />
	<div class="space-y-1.5">
		<Label for="book-dialog-color" class="text-xs">{adminStrings.bookThemeColorLabel}</Label>
		<Input
			id="book-dialog-color"
			name="themeColor"
			defaultValue={book?.themeColor ?? ''}
			placeholder={adminStrings.bookThemeColorPlaceholder}
			class="font-mono text-xs uppercase"
			maxlength={6}
		/>
	</div>
</div>

<div class="space-y-1.5">
	<Label for="book-dialog-description" class="text-xs">{adminStrings.bookDescLabel}</Label>
	<Textarea
		id="book-dialog-description"
		name="description"
		defaultValue={book?.description ?? ''}
		rows={3}
		placeholder={adminStrings.bookDescPlaceholder}
	/>
</div>

<ImageField
	urlField="coverUrl"
	value={book?.coverUrl ?? null}
	blurhash={book?.blurhash}
	label={adminStrings.bookCoverLabel}
	aspect="cover"
	hint={adminStrings.bookCoverHint}
	defaultFolder="books"
	bookId={book?.id ?? null}
/>
