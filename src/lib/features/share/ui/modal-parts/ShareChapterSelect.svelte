<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import type { ShareChapterLike } from './shareModal';

	let {
		chapters,
		selectedChapterId,
		onSelect
	}: {
		chapters: readonly ShareChapterLike[];
		selectedChapterId: string;
		onSelect: (chapterId: string) => void;
	} = $props();

	const CHIP_CLASS = 'rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors';
</script>

<div class="space-y-1">
	<label for="share-chapter-select" class="text-xs font-medium text-foreground">
		{strings.share.selectChapter}
	</label>
	{#if chapters.length > 0}
		{#if chapters.length < 3}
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
			<select
				id="share-chapter-select"
				value={selectedChapterId}
				onchange={(e) => onSelect(e.currentTarget.value)}
				class="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium shadow-xs focus:ring-2 focus:ring-primary focus:outline-none"
			>
				{#each chapters as ch (ch.id)}
					<option value={ch.id}>
						{strings.share.chapterOption(ch.chapterNumber, ch.title)}
					</option>
				{/each}
			</select>
		{/if}
	{:else}
		<p class="text-xs text-muted-foreground">{strings.share.noChapters}</p>
	{/if}
</div>
