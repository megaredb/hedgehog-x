<script lang="ts">
	import { untrack } from 'svelte';
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { Switch } from '$lib/shared/ui/switch';
	import type { AdminVolume } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';
	import ContentStatusSelect from './ContentStatusSelect.svelte';

	interface Props {
		bookId: string;
		volume?: AdminVolume | null;
	}

	let { bookId, volume = null }: Props = $props();

	let published = $state(untrack(() => volume?.published ?? false));
	const editing = $derived(Boolean(volume));
</script>

<input type="hidden" name="bookId" value={bookId} />
<input type="hidden" name="published" value={String(published)} />
{#if editing}
	<input type="hidden" name="id" value={volume?.id ?? ''} />
{/if}

<div class="grid gap-3 sm:grid-cols-3">
	<div class="space-y-1.5">
		<Label for="volume-form-number" class="text-xs">{adminStrings.volumeNumberLabel}</Label>
		<Input
			id="volume-form-number"
			name="volumeNumber"
			type="number"
			min="1"
			defaultValue={volume?.volumeNumber ?? ''}
			placeholder={adminStrings.volumeNumberPlaceholder}
			class="font-mono text-xs"
		/>
		<p class="text-[11px] text-muted-foreground">{adminStrings.volumeNumberHint}</p>
	</div>
	<div class="space-y-1.5">
		<Label for="volume-form-sort-order" class="text-xs">{adminStrings.volumeSortOrderLabel}</Label>
		<Input
			id="volume-form-sort-order"
			name="sortOrder"
			type="number"
			min="0"
			defaultValue={volume?.sortOrder ?? ''}
			placeholder={adminStrings.volumeSortOrderPlaceholder}
			class="font-mono text-xs"
		/>
	</div>
	<ContentStatusSelect id="volume-form-status" value={volume?.status ?? 'ongoing'} />
</div>

<div class="space-y-1.5">
	<Label for="volume-form-title" class="text-xs">{adminStrings.volumeTitleLabel}</Label>
	<Input
		id="volume-form-title"
		name="title"
		required
		maxlength={255}
		defaultValue={volume?.title ?? ''}
		placeholder={adminStrings.volumeTitlePlaceholder}
	/>
</div>

<label
	class="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-muted/20 p-3 text-xs"
>
	<span>
		<span class="block font-medium">{adminStrings.volumePublishedLabel}</span>
		<span class="mt-0.5 block text-[11px] text-muted-foreground">
			{adminStrings.volumePublishedHint}
		</span>
	</span>
	<Switch bind:checked={published} aria-label={adminStrings.volumePublishedAria} />
</label>

<div class="space-y-1.5">
	<Label for="volume-form-display-label" class="text-xs">
		{adminStrings.volumeDisplayLabel}
	</Label>
	<Input
		id="volume-form-display-label"
		name="displayLabel"
		maxlength={120}
		defaultValue={volume?.displayLabel ?? ''}
		placeholder={adminStrings.volumeDisplayLabelPlaceholder}
	/>
	<p class="text-[11px] text-muted-foreground">
		{adminStrings.volumeDisplayLabelHint}
	</p>
</div>

<div class="space-y-1.5">
	<Label for="volume-form-badge-label" class="text-xs">
		{adminStrings.volumeBadgeLabel}
	</Label>
	<Input
		id="volume-form-badge-label"
		name="badgeLabel"
		maxlength={80}
		defaultValue={volume?.badgeLabel ?? ''}
		placeholder={adminStrings.volumeBadgeLabelPlaceholder}
	/>
	<p class="text-[11px] text-muted-foreground">
		{adminStrings.volumeBadgeLabelHint}
	</p>
</div>

<div class="space-y-1.5">
	<Label for="volume-form-description" class="text-xs">{adminStrings.bookDescLabel}</Label>
	<Textarea
		id="volume-form-description"
		name="description"
		rows={3}
		defaultValue={volume?.description ?? ''}
		placeholder={adminStrings.volumeDescPlaceholder}
	/>
</div>

<ImageField
	urlField="coverUrl"
	value={volume?.coverUrl ?? null}
	blurhash={volume?.blurhash}
	label={adminStrings.volumeCoverLabel}
	aspect="cover"
	hint={adminStrings.r2ImageHint}
	defaultFolder="volumes"
	{bookId}
	volumeId={volume?.id ?? null}
/>
