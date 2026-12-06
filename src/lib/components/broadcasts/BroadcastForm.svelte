<script lang="ts">
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Play } from '@lucide/svelte';
	import ChapterPicker, { type PickerBook } from './ChapterPicker.svelte';
	import CoverDropzone from './CoverDropzone.svelte';
	import DateTimePicker from '$lib/components/ui/date-time-picker.svelte';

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
		coverOptions?: Array<{ url: string; label: string }>;
		coverUploadsEnabled?: boolean;
		coverMaxBytes?: number;
	}

	let {
		library,
		editing,
		coverOptions = [],
		coverUploadsEnabled = true,
		coverMaxBytes = 15 * 1024 * 1024
	}: Props = $props();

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
	let scheduledStartAt = $state(
		untrack(() => (editing ? moscowInput(editing.scheduledStartAt) : defaultStart))
	);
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

		<div class="space-y-1">
			<DateTimePicker
				name="scheduledStartAt"
				label="Начало (Москва)"
				bind:value={scheduledStartAt}
				required
			/>
		</div>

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
			{#if coverUploadsEnabled}
				<CoverDropzone existingUrl={editing?.coverUrl ?? null} maxBytes={coverMaxBytes} />
				<p class="text-[11px] text-muted-foreground">
					PNG, JPEG, WebP, GIF. Свою обложку можно заменить в любое время до старта.
				</p>
			{:else}
				<select
					name="coverUrl"
					class="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus:border-primary"
				>
					<option value="">Без обложки</option>
					{#each coverOptions as option (option.url)}
						<option value={option.url} selected={editing?.coverUrl === option.url}
							>{option.label}</option
						>
					{/each}
					{#if editing?.coverUrl && !coverOptions.some((option) => option.url === editing?.coverUrl)}
						<option value={editing.coverUrl} selected>Текущая обложка</option>
					{/if}
				</select>
				<p class="text-[11px] text-muted-foreground">
					Загрузка своих обложек отключена администратором. Доступны изображения из R2 (обложки книг
					и томов).
				</p>
			{/if}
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
