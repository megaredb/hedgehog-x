<script lang="ts">
	import { Check } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { EntitySelect } from '$lib/shared/ui/select-field';
	import type { ShareChapterLike } from './shareModal';

	let {
		chapters,
		selectedChapterId,
		onSelect,
		inline = false
	}: {
		chapters: readonly ShareChapterLike[];
		selectedChapterId: string;
		onSelect: (chapterId: string) => void;
		/** Render the list directly inside an AdaptiveNavigator layer. */
		inline?: boolean;
	} = $props();

	const CHIP_CLASS = 'rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors';

	const chapterOptions = $derived(
		chapters.map((ch) => ({
			value: ch.id,
			label: strings.share.chapterOption(ch.chapterNumber, ch.title)
		}))
	);
</script>

<div class="space-y-1">
	{#if !inline}
		<label for="share-chapter-select" class="text-xs font-medium text-foreground">
			{strings.share.selectChapter}
		</label>
	{/if}
	{#if chapters.length > 0}
		{#if inline}
			<div class="grid gap-1" role="group" aria-label={strings.share.selectChapter}>
				{#each chapters as ch (ch.id)}
					<button
						type="button"
						aria-pressed={selectedChapterId === ch.id}
						class="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-medium transition {selectedChapterId ===
						ch.id
							? 'bg-primary/10 text-primary'
							: 'text-foreground hover:bg-muted/60'}"
						onclick={() => onSelect(ch.id)}
					>
						<span class="min-w-0 flex-1"
							>{strings.share.chapterOption(ch.chapterNumber, ch.title)}</span
						>
						{#if selectedChapterId === ch.id}<Check class="size-4 shrink-0" />{/if}
					</button>
				{/each}
			</div>
		{:else if chapters.length < 3}
			<div
				class="flex flex-wrap gap-1 rounded-xl border border-input bg-muted/40 p-1"
				role="group"
				aria-label={strings.share.selectChapter}
			>
				{#each chapters as ch (ch.id)}
					<button
						type="button"
						aria-pressed={selectedChapterId === ch.id}
						class="{CHIP_CLASS} {selectedChapterId === ch.id
							? 'bg-background text-foreground shadow-xs'
							: 'text-muted-foreground hover:text-foreground'}"
						onclick={() => onSelect(ch.id)}
					>
						{strings.share.chapterOption(ch.chapterNumber, ch.title)}
					</button>
				{/each}
			</div>
		{:else}
			<EntitySelect
				width="full"
				id="share-chapter-select"
				value={selectedChapterId}
				options={chapterOptions}
				ariaLabel={strings.share.selectChapter}
				onValueChange={onSelect}
			/>
		{/if}
	{:else}
		<p class="text-xs text-muted-foreground">{strings.share.noChapters}</p>
	{/if}
</div>
