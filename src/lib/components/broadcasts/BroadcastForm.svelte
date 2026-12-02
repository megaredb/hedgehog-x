<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Play } from '@lucide/svelte';
	import ChapterPicker, { type PickerBook } from './ChapterPicker.svelte';
	import CoverDropzone from './CoverDropzone.svelte';

	interface Editing {
		id: string;
		chapterId: string;
		title: string;
		description: string | null;
		coverUrl: string | null;
		scheduledStartAt: string;
		versionId: string;
		chatEnabled: boolean;
		saveRecording: boolean;
	}

	interface Props {
		library: PickerBook[];
		editing: Editing | null;
	}

	let { library, editing }: Props = $props();

	function moscowInput(value: Date | string): string {
		const date = value instanceof Date ? value : new Date(value);
		const parts = new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Europe/Moscow',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		}).formatToParts(date);
		const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
		return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
	}

	const defaultStart = moscowInput(new Date(Date.now() + 15 * 60 * 1000));
</script>

{#if page.form?.error}
	<p
		class="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
		role="alert"
	>
		{page.form.error}
	</p>
{/if}

<form
	method="POST"
	enctype="multipart/form-data"
	action={editing ? '?/updateBroadcast' : '?/createBroadcast'}
	class="space-y-5"
>
	{#if editing}
		<input type="hidden" name="id" value={editing.id} />
	{/if}

	<div class="grid gap-4 sm:grid-cols-2">
		<div class="space-y-1 sm:col-span-2">
			<Label class="text-xs">Книга, том и глава</Label>
			<ChapterPicker
				books={library}
				selected={editing?.chapterId ?? null}
				selectedVersion={editing?.versionId ?? 'default'}
			/>
		</div>

		<label class="space-y-1">
			<Label class="text-xs">Название</Label>
			<Input
				name="title"
				maxlength={255}
				required
				value={editing?.title ?? ''}
				placeholder="Вечернее чтение"
			/>
		</label>

		<label class="space-y-1">
			<Label class="text-xs">Начало (Москва)</Label>
			<Input
				type="datetime-local"
				name="scheduledStartAt"
				required
				value={editing ? moscowInput(editing.scheduledStartAt) : defaultStart}
			/>
		</label>

		<label class="space-y-1 sm:col-span-2">
			<Label class="text-xs">Описание</Label>
			<Textarea
				name="description"
				rows={4}
				maxlength={4000}
				value={editing?.description ?? ''}
				placeholder="О чём трансляция (необязательно)"
			/>
		</label>

		<div class="space-y-1 sm:col-span-2">
			<Label class="text-xs">Обложка</Label>
			<CoverDropzone existingUrl={editing?.coverUrl ?? null} />
		</div>
	</div>

	<div class="flex flex-wrap gap-4 text-sm">
		<label class="flex items-center gap-2">
			<input
				type="checkbox"
				name="chatEnabled"
				value="true"
				checked={editing ? editing.chatEnabled : true}
				class="h-4 w-4 accent-primary"
			/>
			Чат включён
		</label>
		<label class="flex items-center gap-2">
			<input
				type="checkbox"
				name="keepRecording"
				value="true"
				checked={editing ? editing.saveRecording : true}
				class="h-4 w-4 accent-primary"
			/>
			Оставить в записях после эфира
		</label>
	</div>

	<div class="flex flex-wrap items-center gap-3">
		<Button type="submit" class="gap-1.5">
			<Play class="h-4 w-4" />
			{editing ? 'Сохранить изменения' : 'Создать трансляцию'}
		</Button>
		<p class="text-[11px] text-muted-foreground">
			Одна активная/запланированная трансляция, старт не позже +30 дней, до 3 в день.
		</p>
	</div>
</form>
