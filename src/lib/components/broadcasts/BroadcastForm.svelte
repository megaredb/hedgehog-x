<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Play } from '@lucide/svelte';

	interface ChapterOption {
		id: string;
		title: string;
		durationSeconds: number;
		volumeTitle: string;
		bookTitle: string;
	}

	interface Editing {
		id: string;
		chapterId: string;
		title: string;
		description: string | null;
		coverUrl: string | null;
		scheduledStartAt: string;
		chatEnabled: boolean;
		saveRecording: boolean;
	}

	interface Props {
		chapters: ChapterOption[];
		editing: Editing | null;
	}

	let { chapters, editing }: Props = $props();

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

<form method="POST" action={editing ? '?/updateBroadcast' : '?/createBroadcast'} class="space-y-5">
	{#if editing}
		<input type="hidden" name="id" value={editing.id} />
	{/if}

	<div class="grid gap-4 sm:grid-cols-2">
		<label class="space-y-1 sm:col-span-2">
			<Label class="text-xs">Глава</Label>
			<select
				name="chapterId"
				required
				class="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary"
			>
				<option value="" disabled selected={!editing}>Выберите опубликованную главу</option>
				{#each chapters as chapter (chapter.id)}
					<option value={chapter.id} selected={editing?.chapterId === chapter.id}>
						{chapter.bookTitle} · {chapter.volumeTitle} · {chapter.title}
					</option>
				{/each}
			</select>
			<p class="text-[11px] text-muted-foreground">
				Слушатели услышат аудио главы. Вести эфир будете вы.
			</p>
		</label>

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

		<label class="space-y-1 sm:col-span-2">
			<Label class="text-xs">Обложка</Label>
			<Input type="file" name="coverFile" accept="image/png,image/jpeg,image/webp,image/gif" />
			<p class="text-[11px] text-muted-foreground">
				PNG, JPEG, WebP или GIF. Если не выбрать файл, возьмётся обложка тома{editing
					? ' (текущая сохранится)'
					: ''}.
			</p>
		</label>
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
