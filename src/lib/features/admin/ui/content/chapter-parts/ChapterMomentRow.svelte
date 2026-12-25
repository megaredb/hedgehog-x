<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Save, Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { EntitySelect } from '$lib/shared/ui/select-field';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { formatDuration, preserveScroll } from '$lib/shared/lib/utils';
	import type { AdminChapterMoment, AdminIllustration } from '../types';
	import {
		illustrationOptionLabel,
		momentSaveFailureMessage,
		studioTimecodeMax
	} from './chapter-timeline';

	interface Props {
		moment: AdminChapterMoment;
		illustration?: AdminIllustration;
		illustrations: AdminIllustration[];
		effectiveDuration: number;
		titleDraft: string;
		timeDraft: number;
		illustrationDraft: string;
		onTitleInput: (value: string) => void;
		onTimeChange: (value: number) => void;
		onIllustrationChange: (value: string) => void;
		onSeek: (seconds: number) => void;
		onDelete: (moment: AdminChapterMoment) => void;
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let {
		moment,
		illustration,
		illustrations,
		effectiveDuration,
		titleDraft,
		timeDraft,
		illustrationDraft,
		onTitleInput,
		onTimeChange,
		onIllustrationChange,
		onSeek,
		onDelete,
		onToast
	}: Props = $props();

	const momentSaveEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'success') {
				await preserveScroll(() => update({ reset: false }));
				onToast('success', 'Момент сохранён');
			} else if (result.type === 'failure') {
				onToast('error', momentSaveFailureMessage(result.data) ?? 'Ошибка сохранения момента');
			}
		};
	};

	const illustrationOptions = $derived([
		{ value: '', label: 'Без иллюстрации' },
		...illustrations.map((ill) => ({
			value: ill.id,
			label: illustrationOptionLabel(ill)
		}))
	]);
</script>

<form
	method="POST"
	action="?/momentSave"
	use:enhance={momentSaveEnhance}
	class="flex flex-wrap items-center gap-2 rounded-xl border border-border/50 bg-card p-2.5"
>
	<input type="hidden" name="id" value={moment.id} />
	<input type="hidden" name="chapterId" value={moment.chapterId} />
	<input type="hidden" name="versionId" value={moment.versionId} />
	<input type="hidden" name="timestampSeconds" value={timeDraft} />
	<input type="hidden" name="illustrationId" value={illustrationDraft} />

	<button
		type="button"
		class="shrink-0 rounded-md bg-muted px-2 py-1 font-mono text-xs font-medium text-primary hover:bg-primary/10"
		onclick={() => onSeek(moment.timestampSeconds)}
		title="Перемотать плеер"
	>
		{formatDuration(moment.timestampSeconds)}
	</button>

	{#if illustration}
		<div class="h-9 w-9 shrink-0 overflow-hidden rounded border border-border/50">
			<BlurhashImage
				src={illustration.imageUrl}
				blurhash={illustration.blurhash}
				alt={illustration.caption || ''}
				class="h-full w-full"
				loading="lazy"
			/>
		</div>
	{/if}

	<Input
		name="title"
		class="h-8 min-w-45 flex-1 text-xs"
		value={titleDraft}
		oninput={(e) => onTitleInput(e.currentTarget.value)}
		maxlength={255}
		required
	/>

	<TimecodeInput
		value={timeDraft}
		max={studioTimecodeMax(effectiveDuration)}
		step={1}
		onchange={onTimeChange}
	/>

	<EntitySelect
		value={illustrationDraft}
		options={illustrationOptions}
		onValueChange={onIllustrationChange}
		ariaLabel="Иллюстрация"
	/>

	<div class="flex items-center gap-1">
		<Button type="submit" size="icon-xs" variant="outline" title="Сохранить">
			<Save class="h-3.5 w-3.5" />
		</Button>
		<Button
			type="button"
			size="icon-xs"
			variant="ghost"
			class="text-destructive hover:text-destructive"
			title="Удалить момент"
			onclick={() => onDelete(moment)}
		>
			<Trash2 class="h-3.5 w-3.5" />
		</Button>
	</div>
</form>
