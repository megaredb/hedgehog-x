<script lang="ts">
	import { Clock, Loader2 } from '@lucide/svelte';
	import type { OfflineChapter, OfflineIllustration } from '$lib/features/offline-db';
	import { Button } from '$lib/shared/ui/button';
	import { Alert } from '$lib/shared/ui/alert';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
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
	let placeOpen = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	const selectedChapter = $derived(chapters.find((chapter) => chapter.id === chapterId) ?? null);
	const selectedIllustration = $derived(
		illustrations.find((illustration) => illustration.id === selectedIllustrationId) ?? null
	);
</script>

<form class="space-y-4" {onsubmit}>
	{#if error}
		<Alert variant="error">{error}</Alert>
	{/if}

	{#if compact}
		<button
			type="button"
			class="w-full rounded-2xl border border-border/60 bg-muted/20 p-4 text-left transition hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			aria-haspopup="dialog"
			onclick={() => (placeOpen = true)}
		>
			<span class="block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
				Место таймкода
			</span>
			<span class="mt-1 block text-sm font-medium">
				{selectedChapter ? selectedChapter.title : 'Выбрать главу'}
			</span>
			<span class="mt-1 block text-xs text-muted-foreground">
				Таймкод: {formatDuration(timestampSeconds)}
			</span>
			<span class="mt-0.5 block text-xs text-muted-foreground">
				{selectedIllustration
					? selectedIllustration.caption || 'Иллюстрация выбрана'
					: 'Без иллюстрации'}
			</span>
		</button>
	{:else}
		<MomentChapterSelect {chapters} {volumeTitles} bind:value={chapterId} />

		<div class="grid gap-3 sm:grid-cols-2">
			<div class="space-y-1.5">
				<Label for="moment-submit-time" class="text-xs">
					<Clock class="mr-1 inline h-3 w-3" />
					Таймкод
				</Label>
				<TimecodeInput
					id="moment-submit-time"
					value={timestampSeconds}
					max={maxDuration}
					step={1}
					onchange={(sec) => (timestampSeconds = sec)}
				/>
			</div>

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
		</div>

		<MomentIllustrationPicker
			{illustrations}
			selectedId={selectedIllustrationId}
			onSelect={onSelectIllustration}
		/>
	{/if}

	{#if compact}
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
	{/if}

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
		<Button type="submit" disabled={submitting}>
			{#if submitting}
				<Loader2 class="mr-1.5 h-3.5 w-3.5 animate-spin" />
			{/if}
			Отправить на проверку
		</Button>
	</div>

	{#if compact}
		<BottomDrawer
			open={placeOpen}
			title="Место таймкода"
			overlayClass="z-[139]"
			class="!z-[140]"
			onCloseRequest={() => (placeOpen = false)}
			onResizeClose={() => (placeOpen = false)}
		>
			<div class="space-y-4">
				<MomentChapterSelect {chapters} {volumeTitles} bind:value={chapterId} />

				<div class="space-y-2 py-1">
					<Label for="moment-submit-time-slider" class="text-xs">
						<Clock class="mr-1 inline h-3 w-3" />
						Таймкод
					</Label>
					<input
						id="moment-submit-time-slider"
						type="range"
						min="0"
						max={Math.max(1, maxDuration)}
						step="1"
						bind:value={timestampSeconds}
						aria-label="Таймкод"
						class="w-full accent-primary"
					/>
					<TimecodeInput
						value={timestampSeconds}
						max={maxDuration}
						step={1}
						onchange={(sec) => (timestampSeconds = sec)}
					/>
				</div>

				<MomentIllustrationPicker
					{illustrations}
					selectedId={selectedIllustrationId}
					onSelect={onSelectIllustration}
				/>
			</div>

			{#snippet footer()}
				<Button type="button" class="w-full" onclick={() => (placeOpen = false)}>Готово</Button>
			{/snippet}
		</BottomDrawer>
	{/if}
</form>
