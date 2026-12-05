<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Lock, Pencil, Play, Plus, Square, Trash2 } from '@lucide/svelte';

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

	interface Props {
		myBroadcasts: MyBroadcast[];
		canHost: boolean;
	}

	let { myBroadcasts, canHost }: Props = $props();
	let showSubscriptionPrompt = $state(false);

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

	{#if showSubscriptionPrompt}
		<div
			class="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-950 dark:text-amber-100"
			role="status"
		>
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div class="flex gap-2">
					<Lock class="mt-0.5 h-4 w-4 shrink-0" />
					<div>
						<p class="font-semibold">Создание трансляций доступно по подписке</p>
						<p class="mt-1 text-xs opacity-80">
							Оформите подписку, чтобы создавать собственные эфиры и записи.
						</p>
					</div>
				</div>
				<div class="flex shrink-0 gap-2">
					<Button href={resolve('/subscription')} size="sm">Оформить подписку</Button>
					<Button variant="ghost" size="sm" onclick={() => (showSubscriptionPrompt = false)}
						>Позже</Button
					>
				</div>
			</div>
		</div>
	{/if}

	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/50 p-4"
	>
		<div>
			<h2 class="text-lg font-bold">Мои трансляции</h2>
			<p class="text-xs text-muted-foreground">
				Создайте свой эфир на главе, управляйте им и возвращайтесь в записи.
			</p>
		</div>
		{#if canHost}
			<Button href={resolve('/broadcasts/new')} class="gap-1.5">
				<Plus class="h-4 w-4" /> Создать трансляцию
			</Button>
		{:else}
			<Button class="gap-1.5" onclick={() => (showSubscriptionPrompt = true)}>
				<Lock class="h-4 w-4" /> Создать трансляцию
			</Button>
		{/if}
	</div>

	{#if myBroadcasts.length > 0}
		<div class="space-y-2">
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
								href="{resolve('/broadcasts/new')}?edit={encodeURIComponent(item.id)}"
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
