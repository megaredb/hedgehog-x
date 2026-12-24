<script lang="ts">
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import { adminStrings } from '$lib/shared/constants';
	import type { AdminChapterOption } from '../types';
	import { normalizePartOrder } from './chapter-dialog';
	import { chapterFieldSelectClass } from './chapter-styles';

	interface Props {
		chapterNumber?: number | string;
		title?: string;
		telegramPostUrl?: string;
		parentOptions: AdminChapterOption[];
		parentChapterId?: string;
		partOrder?: number | string;
		published?: boolean;
	}

	let {
		chapterNumber = $bindable(1),
		title = $bindable(''),
		telegramPostUrl = '',
		parentOptions,
		parentChapterId = $bindable(''),
		partOrder = $bindable(1),
		published = $bindable(false)
	}: Props = $props();

	function handleParentChange() {
		partOrder = normalizePartOrder(parentChapterId, partOrder);
	}
</script>

<div class="grid gap-3 sm:grid-cols-4">
	<div class="space-y-1.5">
		<Label for="chapter-number" class="text-xs">{adminStrings.chapterNumberLabel}</Label>
		<Input
			id="chapter-number"
			name="chapterNumber"
			type="number"
			min="0"
			required
			bind:value={chapterNumber}
			class="font-mono text-xs"
		/>
	</div>
	<div class="space-y-1.5 sm:col-span-3">
		<Label for="chapter-title" class="text-xs">{adminStrings.chapterTitleLabel}</Label>
		<Input
			id="chapter-title"
			name="title"
			required
			maxlength={255}
			bind:value={title}
			placeholder={adminStrings.chapterTitlePlaceholder}
		/>
	</div>
	<div class="space-y-1.5 sm:col-span-4">
		<Label for="chapter-telegram" class="text-xs">{adminStrings.chapterTelegramLabel}</Label>
		<Input
			id="chapter-telegram"
			name="telegramPostUrl"
			defaultValue={telegramPostUrl}
			placeholder="https://t.me/..."
			class="text-xs"
		/>
	</div>
	<div class="space-y-1.5 sm:col-span-4">
		<Label for="chapter-parent" class="text-xs">{adminStrings.chapterParentLabel}</Label>
		<select
			id="chapter-parent"
			name="parentChapterId"
			bind:value={parentChapterId}
			onchange={handleParentChange}
			class={chapterFieldSelectClass}
		>
			<option value="">{adminStrings.chapterStandaloneOption}</option>
			{#each parentOptions as option (option.id)}
				<option value={option.id}>
					{adminStrings.chapterParentOptionPrefix}{option.chapterNumber}. {option.title}
				</option>
			{/each}
		</select>
		<p class="text-[11px] text-muted-foreground">
			{adminStrings.chapterParentHint}
		</p>
		<div class="space-y-1.5">
			<Label for="chapter-part-order" class="text-xs">
				{adminStrings.chapterPartOrderLabel}
			</Label>
			<Input
				id="chapter-part-order"
				name="partOrder"
				type="number"
				min="1"
				bind:value={partOrder}
				class="font-mono text-xs"
			/>
			<p class="text-[11px] text-muted-foreground">
				{adminStrings.chapterPartOrderHint}
			</p>
		</div>
	</div>
</div>

<label
	class="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-muted/20 p-3 text-xs"
>
	<span class="font-medium">{adminStrings.chapterPublishedLabel}</span>
	<Switch bind:checked={published} aria-label={adminStrings.chapterPublishedAria} />
</label>
