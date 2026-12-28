<script lang="ts">
	import { Clock } from '@lucide/svelte';
	import type { OfflineChapter, OfflineIllustration } from '$lib/features/offline-db';
	import { Button } from '$lib/shared/ui/button';
	import { Alert } from '$lib/shared/ui/alert';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import { Slider } from '$lib/shared/ui/slider';
	import MomentChapterSelect from './MomentChapterSelect.svelte';
	import MomentIllustrationPicker from './MomentIllustrationPicker.svelte';
	import { MOMENT_NOTE_MAX_LENGTH, MOMENT_TITLE_MAX_LENGTH } from './moment-submission';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { formatDuration } from '$lib/shared/lib/utils';

	let {
		error,
		submitting,
		chapterId = $bindable(''),
		timestampSeconds = $bindable(0),
		title = $bindable(''),
		note = $bindable(''),
		selectedIllustrationId,
		chapters,
		illustrations,
		volumeTitles,
		maxDuration,
		onSelectIllustration,
		onsubmit,
		onCancel
	}: {
		error: string;
		submitting: boolean;
		chapterId?: string;
		timestampSeconds?: number;
		title?: string;
		note?: string;
		selectedIllustrationId: string;
		chapters: OfflineChapter[];
		illustrations: OfflineIllustration[];
		volumeTitles: Record<string, string>;
		maxDuration: number;
		onSelectIllustration: (id: string) => void;
		onsubmit: (event: SubmitEvent) => void;
		onCancel: () => void;
	} = $props();

	let compact = $state(false);
	let selectionLayer = $state<'chapter' | 'timecode' | 'illustration' | null>(null);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	const selectedChapter = $derived(chapters.find((chapter) => chapter.id === chapterId) ?? null);
	const selectedIllustration = $derived(
		illustrations.find((illustration) => illustration.id === selectedIllustrationId) ?? null
	);
</script>

{#snippet timecodeControl()}
	<div class="space-y-2">
		<Slider
			type="single"
			min={0}
			max={Math.max(1, maxDuration)}
			step={1}
			value={timestampSeconds}
			onValueChange={(value) => {
				if (typeof value === 'number') timestampSeconds = value;
			}}
			aria-label="Таймкод"
		/>
		<TimecodeInput
			value={timestampSeconds}
			max={maxDuration}
			step={1}
			onchange={(sec) => (timestampSeconds = sec)}
		/>
	</div>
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

	{#if compact}
		<div class="space-y-2">
			{@render mobileField(
				'Глава',
				selectedChapter
					? selectedChapter.chapterNumber + '. ' + selectedChapter.title
					: 'Выбрать главу',
				() => (selectionLayer = 'chapter')
			)}
			{@render mobileField(
				'Таймкод',
				formatDuration(timestampSeconds),
				() => (selectionLayer = 'timecode')
			)}
			{@render mobileField(
				'Иллюстрация',
				selectedIllustration
					? selectedIllustration.caption || 'Иллюстрация выбрана'
					: 'Без иллюстрации',
				() => (selectionLayer = 'illustration')
			)}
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

		<MomentIllustrationPicker
			{illustrations}
			selectedId={selectedIllustrationId}
			onSelect={onSelectIllustration}
		/>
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

	<div class="flex justify-end gap-2 pt-1">
		<Button type="button" variant="outline" onclick={onCancel}>Отмена</Button>
		<Button type="submit" loading={submitting}>Отправить на проверку</Button>
	</div>

	{#if compact}
		<BottomDrawer
			open={selectionLayer !== null}
			title={selectionLayer === 'chapter'
				? 'Выбор главы'
				: selectionLayer === 'timecode'
					? 'Выбор таймкода'
					: 'Выбор иллюстрации'}
			overlayClass="z-[139]"
			class="!z-[140]"
			onCloseRequest={() => (selectionLayer = null)}
			onResizeClose={() => (selectionLayer = null)}
		>
			{#if selectionLayer === 'chapter'}
				<MomentChapterSelect
					{chapters}
					{volumeTitles}
					bind:value={chapterId}
					onValueChange={() => (selectionLayer = null)}
				/>
			{:else if selectionLayer === 'timecode'}
				<div class="px-1 py-1">{@render timecodeControl()}</div>
			{:else if selectionLayer === 'illustration'}
				<MomentIllustrationPicker
					{illustrations}
					selectedId={selectedIllustrationId}
					onSelect={onSelectIllustration}
				/>
			{/if}

			{#snippet footer()}
				<Button type="button" class="w-full" onclick={() => (selectionLayer = null)}>Готово</Button>
			{/snippet}
		</BottomDrawer>
	{/if}
</form>
