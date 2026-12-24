<script lang="ts">
	import { Clock, Loader2 } from '@lucide/svelte';
	import type { OfflineChapter, OfflineIllustration } from '$lib/features/offline-db';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import MomentChapterSelect from './MomentChapterSelect.svelte';
	import MomentIllustrationPicker from './MomentIllustrationPicker.svelte';
	import { MOMENT_NOTE_MAX_LENGTH, MOMENT_TITLE_MAX_LENGTH } from './moment-submission';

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
</script>

<form class="space-y-4" {onsubmit}>
	{#if error}
		<p
			class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
			role="alert"
		>
			{error}
		</p>
	{/if}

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
</form>
