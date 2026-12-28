<script lang="ts">
	import type { OfflineChapter } from '$lib/features/offline-db';
	import type { ChapterRowModel } from './chapter-row';
	import ChapterPlayButton from './ChapterPlayButton.svelte';
	import ChapterBadges from './ChapterBadges.svelte';
	import ChapterProgressFill from './ChapterProgressFill.svelte';
	import ChapterProgressStatus from './ChapterProgressStatus.svelte';
	import ChapterActions from './ChapterActions.svelte';
	import MarqueeText from '$lib/shared/ui/MarqueeText.svelte';

	interface Props {
		row: ChapterRowModel;
		onplay: (chapter: OfflineChapter) => void;
		onlike: (e: MouseEvent, chapter: OfflineChapter) => void;
		oncomments: (e: MouseEvent, chapter: OfflineChapter) => void;
		onrowclick: (e: MouseEvent, chapter: OfflineChapter) => void;
		onpointerdown: (e: PointerEvent, chapter: OfflineChapter) => void;
		onpointermove: (e: PointerEvent, chapter: OfflineChapter) => void;
		onpointerup: (e: PointerEvent, chapter: OfflineChapter) => void;
		onpointercancel: (e: PointerEvent, chapter: OfflineChapter) => void;
	}
	let {
		row,
		onplay,
		onlike,
		oncomments,
		onrowclick,
		onpointerdown,
		onpointermove,
		onpointerup,
		onpointercancel
	}: Props = $props();
</script>

<li class="relative" id={`chapter-${row.chapter.id}`}>
	<!--
		Pointer-only seek surface. Keyboard/AT users operate the real <button>
		controls inside (play, like, comments, download); a button role here made
		every inner control nested-interactive (axe: nested-interactive).
	-->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		onclick={(e) => onrowclick(e, row.chapter)}
		onpointerdown={(e) => onpointerdown(e, row.chapter)}
		onpointermove={(e) => onpointermove(e, row.chapter)}
		onpointerup={(e) => onpointerup(e, row.chapter)}
		onpointercancel={(e) => onpointercancel(e, row.chapter)}
		class="group relative flex touch-pan-y flex-col gap-1 p-3.5 transition-colors select-none sm:flex-row sm:items-center sm:justify-between {row.isCurrent
			? 'bg-primary/5'
			: row.isPlayable
				? 'cursor-pointer hover:bg-muted/30'
				: 'cursor-not-allowed opacity-50 grayscale'}"
	>
		<!-- Row fill is the chapter progress; the whole row remains the seek target. -->
		<ChapterProgressFill
			percent={row.progressPercent}
			isCurrent={row.isCurrent}
			enabled={row.isPlayable}
		/>

		<!-- Left section: play button, number, title, progress -->
		<div class="relative z-10 flex min-w-0 flex-1 items-center gap-3.5">
			<ChapterPlayButton
				chapterNumber={row.chapter.chapterNumber}
				chapterTitle={row.chapter.title}
				isAvailable={row.isAvailable}
				isPlayable={row.isPlayable}
				isCurrent={row.isCurrent}
				isPlaying={row.isPlaying}
				isLoading={row.isLoading}
				onplay={() => onplay(row.chapter)}
			/>

			<!-- Chapter title and progress status -->
			<div class="min-w-0 flex-1 pr-2">
				<h2
					class="flex min-w-0 items-center gap-1.5 text-sm leading-snug font-medium transition-colors {row.isCurrent
						? 'font-bold text-primary'
						: 'text-foreground'}"
				>
					{#if row.isCurrent}
						<MarqueeText text={row.title} class="min-w-0 flex-1" />
					{:else}
						<span class="min-w-0 truncate">{row.title}</span>
					{/if}
					<span class="shrink-0">
						<ChapterBadges
							partIndex={row.partIndex}
							isAvailable={row.isAvailable}
							isPlayable={row.isPlayable}
						/>
					</span>
				</h2>

				<ChapterProgressStatus status={row.status} />
			</div>
		</div>

		<ChapterActions
			{row}
			onlike={(e) => onlike(e, row.chapter)}
			oncomments={(e) => oncomments(e, row.chapter)}
		/>
	</div>
</li>
