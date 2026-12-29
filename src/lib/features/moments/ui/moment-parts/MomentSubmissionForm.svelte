<script lang="ts">
	import { ChevronRight, Clock, ImageOff } from '@lucide/svelte';
	import type { OfflineChapter, OfflineIllustration } from '$lib/features/offline-db';
	import { Button } from '$lib/shared/ui/button';
	import { Alert } from '$lib/shared/ui/alert';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import {
		BookmarkEditorRangePanel,
		type EditorRange
	} from '$lib/features/bookmarks/ui/bookmark-parts';
	import CoverGallery from '$lib/features/broadcasts/ui/CoverGallery.svelte';
	import MomentChapterSelect from './MomentChapterSelect.svelte';
	import { MOMENT_NOTE_MAX_LENGTH, MOMENT_TITLE_MAX_LENGTH } from './moment-submission';
	import { formatDuration } from '$lib/shared/lib/utils';

	interface Props {
		error: string;
		submitting: boolean;
		chapterId?: string;
		range: EditorRange;
		title?: string;
		note?: string;
		selectedIllustrationId: string;
		chapters: OfflineChapter[];
		illustrations: OfflineIllustration[];
		volumeTitles: Record<string, string>;
		maxDuration: number;
		onSelectIllustration: (id: string) => void;
		onsubmit: (event: SubmitEvent) => void;
		/** Mobile form inside AdaptiveDrawerStack: field buttons push an in-drawer layer. */
		mobile?: boolean;
		onOpenLayer?: (layer: 'chapter' | 'timecode' | 'illustration') => void;
	}

	let {
		error,
		submitting,
		chapterId = $bindable(''),
		range = $bindable(),
		title = $bindable(''),
		note = $bindable(''),
		selectedIllustrationId,
		chapters,
		illustrations,
		volumeTitles,
		maxDuration,
		onSelectIllustration,
		onsubmit,
		mobile = false,
		onOpenLayer
	}: Props = $props();

	let previewTime = $state(0);
	const selectedChapter = $derived(chapters.find((chapter) => chapter.id === chapterId) ?? null);
	const selectedIllustration = $derived(
		illustrations.find((illustration) => illustration.id === selectedIllustrationId) ?? null
	);
	const coverOptions = $derived(
		illustrations.map((illustration) => ({
			url: illustration.imageUrl,
			label: illustration.caption || 'Иллюстрация'
		}))
	);
	const coverValue = $derived(selectedIllustration?.imageUrl ?? '');

	function selectCover(url: string) {
		const match = illustrations.find((illustration) => illustration.imageUrl === url);
		onSelectIllustration(match?.id ?? '');
	}
</script>

{#snippet timecodeControl()}
	<BookmarkEditorRangePanel
		bind:range
		bind:previewTime
		{maxDuration}
		isPreviewPlaying={false}
		canPreview={false}
		onTogglePreview={() => {}}
		borderless
		showEndToggle={false}
	/>
{/snippet}

{#snippet mobileField(label: string, value: string, onopen: () => void)}
	<button
		type="button"
		class="w-full rounded-2xl border border-border/60 bg-muted/20 p-3 text-left transition hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		aria-haspopup="dialog"
		onclick={onopen}
	>
		<span class="block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
			{label}
		</span>
		<span class="mt-0.5 block text-sm font-medium">{value}</span>
	</button>
{/snippet}

<form class="space-y-4" {onsubmit}>
	{#if error}
		<Alert variant="error">{error}</Alert>
	{/if}

	{#if mobile}
		<div class="space-y-2">
			{@render mobileField(
				'Глава',
				selectedChapter
					? selectedChapter.chapterNumber + '. ' + selectedChapter.title
					: 'Выбрать главу',
				() => onOpenLayer?.('chapter')
			)}
			{@render mobileField('Таймкод', formatDuration(range.startSeconds), () =>
				onOpenLayer?.('timecode')
			)}
			<button
				type="button"
				class="flex w-full items-center gap-3 rounded-2xl border border-border/60 bg-muted/20 p-3 text-left transition hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				aria-haspopup="dialog"
				onclick={() => onOpenLayer?.('illustration')}
			>
				{#if selectedIllustration}
					<img
						src={selectedIllustration.imageUrl}
						alt=""
						class="h-14 w-24 shrink-0 rounded-lg object-cover"
					/>
				{:else}
					<span
						class="flex h-14 w-24 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground"
					>
						<ImageOff class="h-5 w-5" />
					</span>
				{/if}
				<span class="min-w-0 flex-1">
					<span
						class="block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
					>
						Иллюстрация
					</span>
					<span class="mt-0.5 block truncate text-sm font-medium">
						{selectedIllustration
							? selectedIllustration.caption || 'Иллюстрация выбрана'
							: 'Без иллюстрации'}
					</span>
				</span>
				<ChevronRight class="size-4 shrink-0 text-muted-foreground" />
			</button>
		</div>
	{:else}
		<MomentChapterSelect {chapters} {volumeTitles} bind:value={chapterId} />

		<div class="space-y-1.5">
			<Label for="moment-submit-time" class="text-xs">
				<Clock class="mr-1 inline h-3 w-3" />
				Таймкод
			</Label>
			{@render timecodeControl()}
		</div>

		<div class="space-y-1.5">
			<Label class="text-xs">Иллюстрация</Label>
			<CoverGallery options={coverOptions} value={coverValue} onSelect={selectCover} />
		</div>
	{/if}

	<div class="space-y-1.5">
		<Label for="moment-submit-title" class="text-xs">Название момента</Label>
		<Input
			id="moment-submit-title"
			bind:value={title}
			maxlength={MOMENT_TITLE_MAX_LENGTH}
			placeholder="Например: Встреча с ..."
			required
		/>
	</div>

	<div class="space-y-1.5">
		<Label for="moment-submit-note" class="text-xs">Комментарий модератору (необязательно)</Label>
		<Textarea
			id="moment-submit-note"
			bind:value={note}
			rows={2}
			maxlength={MOMENT_NOTE_MAX_LENGTH}
			placeholder="Уточнение по сцене или версии озвучки"
		/>
	</div>

	<div class="pt-1">
		<Button type="submit" class="w-full" loading={submitting}>Отправить на проверку</Button>
	</div>
</form>
