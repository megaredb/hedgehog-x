<script lang="ts">
	import * as Dialog from '$lib/shared/ui/dialog';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';
	import BroadcastChapterPickerContent from './BroadcastChapterPickerContent.svelte';

	interface Props {
		open?: boolean;
		library: PickerBook[];
		/** How many chapters the current programme can still accept in append mode. */
		remaining: number;
		/** In edit mode these chapters start checked and the confirm applies the whole selection. */
		initialSelectedIds?: string[];
		mode?: 'add' | 'edit';
		/** Checked, but locked: a chapter already heard or currently on air in a LIVE broadcast. */
		disabledChapterIds?: string[];
		chapterProgressById?: Record<string, number>;
		currentChapterId?: string | null;
		onAdd: (chapterIds: string[]) => void;
	}

	let {
		open = $bindable(false),
		library,
		remaining,
		initialSelectedIds = [],
		mode = 'add',
		disabledChapterIds = [],
		chapterProgressById = {},
		currentChapterId = null,
		onAdd
	}: Props = $props();
</script>

<BaseModal
	bind:open
	contentClass="max-h-[min(86dvh,880px)] sm:max-h-[min(86dvh,880px)] w-[min(760px,calc(100vw-28px))] sm:w-[min(760px,calc(100vw-28px))] max-w-[calc(100vw-28px)] sm:max-w-[760px] gap-0 sm:gap-0 p-0 sm:p-0"
	bodyClass="modal-body flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-4 sm:p-5"
>
	{#snippet header()}
		<Dialog.Header
			class="shrink-0 gap-1 border-b border-border/60 px-5 py-4 pr-12 text-left sm:px-6"
		>
			<Dialog.Title class="text-lg font-bold sm:text-xl">
				{strings.broadcasts.programDialogTitle}
			</Dialog.Title>
			<Dialog.Description class="text-xs text-muted-foreground">
				{strings.broadcasts.programDialogDescription}
			</Dialog.Description>
		</Dialog.Header>
	{/snippet}

	{#if open}
		<BroadcastChapterPickerContent
			{library}
			{remaining}
			{initialSelectedIds}
			{mode}
			{disabledChapterIds}
			{chapterProgressById}
			{currentChapterId}
			onAdd={(ids) => {
				onAdd(ids);
				open = false;
			}}
		/>
	{/if}
</BaseModal>
