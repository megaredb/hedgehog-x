<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Badge } from '$lib/components/ui/badge';
	import { Pencil, Play, Square, Trash2, Radio } from '@lucide/svelte';

	interface MyBroadcast {
		id: string;
		title: string;
		scheduledStartAt: Date | string;
		startedAt: Date | string | null;
		endedAt: Date | string | null;
		publishedAt: Date | string | null;
		chatEnabled: boolean;
		saveRecording: boolean;
		chapterTitle: string;
		durationSeconds: number;
	}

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
		myBroadcasts: MyBroadcast[];
		chapters: ChapterOption[];
		editing: Editing | null;
	}

	let { myBroadcasts, chapters, editing }: Props = $props();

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
	const hasActive = $derived(myBroadcasts.some((item) => !item.endedAt));

	function formatDateTime(value: Date | string): string {
		return new Date(value).toLocaleString('ru-RU', {
			day: 'numeric',
			month: 'long',
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'Europe/Moscow'
		});
	}

	function broadcastState(item: MyBroadcast): {
		label: string;
		tone: 'live' | 'scheduled' | 'ended';
	} {
		if (item.endedAt) return { label: item.publishedAt ? 'Запись' : 'Завершена', tone: 'ended' };
		if (item.startedAt) return { label: 'В эфире', tone: 'live' };
		return { label: 'Запланирована', tone: 'scheduled' };
	}
</script>

<div class="space-y-4">
	{#if page.form?.error}
		<p
			class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
			role="alert"
		>
			{page.form.error}
		</p>
	{:else if page.form?.success}
		<p
			class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
			role="status"
		>
			{page.form.message ?? 'Готово'}
		</p>
	{/if}

	<div class="rounded-2xl border border-border/60 bg-card/50 p-5">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex items-center gap-2">
				<Radio class="h-5 w-5 text-primary" />
				<div>
					<h2 class="text-lg font-bold">
						{editing ? 'Редактировать трансляцию' : 'Своя трансляция'}
					</h2>
					<p class="text-xs text-muted-foreground">
						Прослушивание главы с чатом. Аудио и иллюстрации ведёт автор трансляции.
					</p>
				</div>
			</div>
			{#if editing}
				<a
					href={resolve('/broadcasts')}
					class="text-xs text-muted-foreground hover:text-foreground"
				>
					Отменить редактирование
				</a>
			{/if}
		</div>

		{#if editing || !hasActive}
			<form
				method="POST"
				action={editing ? '?/updateBroadcast' : '?/createBroadcast'}
				use:enhance
				class="mt-4 space-y-4"
			>
				{#if editing}
					<input type="hidden" name="id" value={editing.id} />
				{/if}
				<div class="grid gap-3 sm:grid-cols-2">
					<label class="space-y-1 sm:col-span-2">
						<Label class="text-xs">Глава</Label>
						<select
							name="chapterId"
							required
							class="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus:border-primary"
						>
							<option value="" disabled selected={!editing}>Выберите опубликованную главу</option>
							{#each chapters as chapter (chapter.id)}
								<option value={chapter.id} selected={editing?.chapterId === chapter.id}>
									{chapter.bookTitle} · {chapter.volumeTitle} · {chapter.title}
								</option>
							{/each}
						</select>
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
							rows={3}
							maxlength={4000}
							value={editing?.description ?? ''}
							placeholder="О чём трансляция (необязательно)"
						/>
					</label>
					<label class="space-y-1 sm:col-span-2">
						<Label class="text-xs">Обложка</Label>
						<Input
							type="file"
							name="coverFile"
							accept="image/png,image/jpeg,image/webp,image/gif"
						/>
						<p class="text-[11px] text-muted-foreground">
							Если не выбрать файл, возьмётся обложка тома{editing ? ' (текущая сохранится)' : ''}.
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

				<div class="flex flex-wrap items-center gap-2">
					<Button type="submit" size="sm" class="gap-1.5">
						<Play class="h-4 w-4" />
						{editing ? 'Сохранить изменения' : 'Создать трансляцию'}
					</Button>
					<span class="text-[11px] text-muted-foreground">
						Одна активная/запланированная трансляция, старт не позже +30 дней, до 3 в день.
					</span>
				</div>
			</form>
		{:else}
			<p
				class="mt-4 rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground"
			>
				У вас уже есть активная или запланированная трансляция — управляйте ей в списке ниже.
			</p>
		{/if}
	</div>

	{#if myBroadcasts.length > 0}
		<div class="space-y-2">
			<h3 class="text-sm font-semibold">Мои трансляции</h3>
			{#each myBroadcasts as item (item.id)}
				{@const state = broadcastState(item)}
				<div
					class="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-card/40 p-3"
				>
					<div class="min-w-0 flex-1">
						<div class="flex flex-wrap items-center gap-2">
							<p class="truncate text-sm font-semibold">{item.title}</p>
							<Badge
								variant={state.tone === 'live' ? 'destructive' : 'secondary'}
								class="text-[10px]"
							>
								{state.label}
							</Badge>
							{#if !item.chatEnabled}
								<Badge variant="outline" class="text-[10px]">Чат выключен</Badge>
							{/if}
						</div>
						<p class="truncate text-xs text-muted-foreground">
							{item.chapterTitle} · {formatDateTime(item.scheduledStartAt)}
						</p>
					</div>
					<div class="flex flex-wrap items-center gap-1.5">
						{#if !item.startedAt && !item.endedAt}
							<form method="POST" action="?/startBroadcast">
								<input type="hidden" name="id" value={item.id} />
								<Button type="submit" size="sm" class="gap-1.5">
									<Play class="h-3.5 w-3.5" /> Начать
								</Button>
							</form>
							<a
								href="{resolve('/broadcasts')}?edit={encodeURIComponent(item.id)}"
								class="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
							>
								<Pencil class="h-3.5 w-3.5" /> Изменить
							</a>
						{:else if item.startedAt && !item.endedAt}
							<form method="POST" action="?/endBroadcast">
								<input type="hidden" name="id" value={item.id} />
								<Button type="submit" size="sm" variant="destructive" class="gap-1.5">
									<Square class="h-3.5 w-3.5" /> Завершить
								</Button>
							</form>
						{/if}
						<a
							href={resolve('/broadcasts/[id]', { id: item.id })}
							class="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
						>
							Открыть
						</a>
						<form method="POST" action="?/deleteBroadcast">
							<input type="hidden" name="id" value={item.id} />
							<Button
								type="submit"
								size="icon"
								variant="ghost"
								class="h-8 w-8 text-muted-foreground hover:text-destructive"
								aria-label="Удалить трансляцию"
							>
								<Trash2 class="h-4 w-4" />
							</Button>
						</form>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>
