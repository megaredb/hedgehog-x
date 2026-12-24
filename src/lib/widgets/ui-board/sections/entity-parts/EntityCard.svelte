<script lang="ts" module>
	export type EntityKind =
		'book' | 'volume' | 'chapter' | 'donor' | 'benefit' | 'listening' | 'error' | 'moment';
	export type EntityState =
		'default' | 'hover' | 'pressed' | 'selected' | 'loading' | 'warning' | 'error' | 'disabled';
</script>

<script lang="ts">
	import {
		BookOpen,
		Check,
		CheckCircle2,
		CircleAlert,
		Clock,
		Crown,
		FileAudio,
		Heart,
		Headphones,
		Layers,
		MessageCircle,
		Play,
		Trash2,
		TriangleAlert,
		X
	} from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card } from '$lib/shared/ui/card';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { Progress } from '$lib/shared/ui/progress';
	import { Skeleton } from '$lib/shared/ui/skeleton';

	let { kind, state = 'default' }: { kind: EntityKind; state?: EntityState } = $props();

	const loading = $derived(state === 'loading');
	const disabled = $derived(state === 'disabled');
	const warning = $derived(state === 'warning');
	const failed = $derived(state === 'error');

	const notices: Record<EntityKind, { warning: string; error: string }> = {
		book: {
			warning: 'Не опубликована — скрыта из каталога',
			error: 'Не удалось загрузить обложку'
		},
		volume: { warning: 'Том не опубликован', error: 'Не удалось загрузить главы' },
		chapter: { warning: 'Аудио ещё не загружено', error: 'Ошибка воспроизведения' },
		donor: { warning: 'Сумма скрыта донатером', error: 'Не удалось загрузить донаты' },
		benefit: { warning: 'Бонус выключен в настройках', error: 'Секция не загрузилась' },
		listening: { warning: 'Сессия ещё не завершена', error: 'Не удалось сохранить прогресс' },
		error: { warning: 'Запись помечена как решённая', error: 'Повтор ошибки участился' },
		moment: { warning: 'Ждёт проверки больше 3 дней', error: 'Аудио недоступно для предпросмотра' }
	};
	const notice = $derived(notices[kind]);
	const cardStateClass = $derived(
		state === 'selected'
			? 'border-primary/60 ring-1 ring-primary/25'
			: warning
				? 'border-warning-500/60'
				: failed
					? 'border-destructive/60'
					: 'border-border/60'
	);
</script>

{#if loading}
	<Card
		class="w-[238px] gap-0 overflow-hidden rounded-2xl border border-border/60 bg-card/60 py-0 shadow-xs ring-0"
		aria-busy="true"
		aria-label="Загрузка сущности"
	>
		{#if kind === 'book'}
			<Skeleton class="aspect-[16/9] w-full rounded-none" />
			<div class="space-y-2 p-4">
				<Skeleton class="h-4 w-4/5" />
				<Skeleton class="h-3 w-full" />
				<Skeleton class="h-3 w-2/3" />
				<div class="flex gap-2 pt-1">
					<Skeleton class="h-3 w-16" />
					<Skeleton class="h-3 w-14" />
				</div>
			</div>
		{:else if kind === 'volume'}
			<div class="flex gap-3 p-4">
				<Skeleton class="h-[76px] w-[57px] shrink-0 rounded-lg" />
				<div class="flex-1 space-y-2 pt-0.5">
					<Skeleton class="h-4 w-12 rounded-full" />
					<Skeleton class="h-4 w-5/6" />
					<Skeleton class="h-3 w-1/2" />
					<Skeleton class="h-3 w-2/3" />
				</div>
			</div>
		{:else if kind === 'chapter'}
			<div class="flex items-start gap-3 p-4">
				<Skeleton class="h-8 w-8 shrink-0 rounded-full" />
				<div class="flex-1 space-y-2">
					<div class="flex justify-between">
						<Skeleton class="h-3 w-14" />
						<Skeleton class="h-3 w-10" />
					</div>
					<Skeleton class="h-4 w-4/5" />
					<Skeleton class="h-1.5 w-full rounded-full" />
				</div>
			</div>
		{:else if kind === 'donor'}
			<div class="flex items-center gap-3 p-4">
				<Skeleton class="h-11 w-11 shrink-0 rounded-full" />
				<div class="flex-1 space-y-2">
					<Skeleton class="h-4 w-3/4" />
					<Skeleton class="h-3 w-1/2" />
				</div>
			</div>
			<div class="px-4 pb-4"><Skeleton class="h-10 w-full rounded-lg" /></div>
		{:else if kind === 'benefit'}
			<div class="space-y-3 p-4">
				<div class="flex items-center justify-between">
					<Skeleton class="h-10 w-10 rounded-xl" />
					<Skeleton class="h-4 w-16 rounded-full" />
				</div>
				<Skeleton class="h-4 w-1/2" />
				<Skeleton class="h-3 w-full" />
				<Skeleton class="h-3 w-4/5" />
			</div>
		{:else if kind === 'listening'}
			<div class="flex items-center gap-3 p-4 pb-2">
				<Skeleton class="h-10 w-10 shrink-0 rounded-xl" />
				<div class="flex-1 space-y-2">
					<Skeleton class="h-4 w-3/4" />
					<Skeleton class="h-3 w-1/2" />
				</div>
			</div>
			<div class="space-y-2 px-4 pb-4">
				<Skeleton class="h-1.5 w-full rounded-full" />
				<div class="flex justify-between">
					<Skeleton class="h-3 w-16" />
					<Skeleton class="h-3 w-20" />
				</div>
			</div>
		{:else}
			<div class="space-y-2.5 p-4">
				<div class="flex gap-1.5">
					<Skeleton class="h-4 w-14 rounded-full" />
					<Skeleton class="h-4 w-10 rounded-full" />
					<Skeleton class="h-4 w-8 rounded-full" />
				</div>
				<Skeleton class="h-4 w-5/6" />
				<Skeleton class="h-3 w-full" />
				<Skeleton class="h-3 w-2/3" />
				<div class="flex gap-2 pt-1">
					<Skeleton class="h-7 w-20" />
					<Skeleton class="h-7 w-7" />
				</div>
			</div>
		{/if}
	</Card>
{:else}
	<Card
		class="ub-force-surface w-[238px] gap-0 overflow-hidden rounded-2xl border bg-card py-0 text-left shadow-xs ring-0 transition-all {cardStateClass} {disabled
			? 'pointer-events-none opacity-50 grayscale-[0.35] select-none'
			: ''}"
		data-entity={kind}
		data-state={state}
		aria-disabled={disabled ? 'true' : undefined}
		inert={disabled}
	>
		{#if warning || failed}
			<div
				class="flex items-start gap-1.5 border-b px-3 py-2 text-[11px] leading-snug font-medium {warning
					? 'border-warning-500/30 bg-warning-500/10 text-warning-700 dark:text-warning-300'
					: 'border-destructive/30 bg-destructive/10 text-destructive'}"
				role={failed ? 'alert' : 'status'}
			>
				{#if warning}
					<TriangleAlert class="mt-px h-3.5 w-3.5 shrink-0" />
				{:else}
					<CircleAlert class="mt-px h-3.5 w-3.5 shrink-0" />
				{/if}
				<span>{warning ? notice.warning : notice.error}</span>
			</div>
		{/if}

		{#if kind === 'book'}
			<div class="relative aspect-[16/9] w-full overflow-hidden bg-muted">
				<div
					class="absolute inset-0 flex items-center justify-center bg-linear-to-br from-primary/25 via-muted to-secondary"
				>
					<BookOpen class="h-9 w-9 text-primary/70" />
				</div>
				<Badge
					variant="secondary"
					class="absolute top-2 left-2 bg-background/80 text-[10px] text-foreground backdrop-blur-sm"
					>Книга</Badge
				>
			</div>
			<div class="space-y-2 p-4">
				<h3 class="line-clamp-1 text-base font-semibold">Хроники Тишины</h3>
				<p class="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
					Древний орден хранит звуки, которые не должны были выжить.
				</p>
				<div class="flex items-center gap-3 text-[11px] text-muted-foreground">
					<span class="inline-flex items-center gap-1"><Layers class="h-3.5 w-3.5" />4 тома</span>
					<span class="inline-flex items-center gap-1"
						><FileAudio class="h-3.5 w-3.5" />86 глав</span
					>
				</div>
			</div>
		{:else if kind === 'volume'}
			<div class="flex gap-3 p-4">
				<div class="relative h-[76px] w-[57px] shrink-0 overflow-hidden rounded-lg bg-muted">
					<div
						class="absolute inset-0 bg-linear-to-br from-primary/25 via-muted to-secondary"
					></div>
					<Layers
						class="absolute top-1/2 left-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-primary/70"
					/>
				</div>
				<div class="min-w-0 flex-1 space-y-1.5">
					<Badge variant="outline" class="h-4 px-1.5 font-mono text-[10px]">Том 1</Badge>
					<h3 class="line-clamp-2 text-sm leading-snug font-bold">Начало</h3>
					<p class="line-clamp-1 text-[11px] text-muted-foreground">Хроники Тишины</p>
					<div class="flex items-center justify-between gap-1.5 text-[10px] text-muted-foreground">
						<span class="inline-flex items-center gap-1 whitespace-nowrap">
							<FileAudio class="h-3 w-3" />24 главы
						</span>
						<span class="whitespace-nowrap">6 ч 40 мин</span>
					</div>
				</div>
			</div>
		{:else if kind === 'chapter'}
			<div class="flex items-start gap-3 p-3.5">
				<Button
					type="button"
					size="icon-sm"
					variant={state === 'selected' ? 'default' : 'secondary'}
					class="mt-0.5 rounded-full"
					aria-label="Воспроизвести главу"
					{disabled}
				>
					<Play class="ml-0.5 h-3.5 w-3.5 fill-current" />
				</Button>
				<div class="min-w-0 flex-1 space-y-1.5">
					<div class="flex items-center justify-between gap-2">
						<span class="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase"
							>Глава 7</span
						>
						<span class="font-mono text-[10px] text-muted-foreground">18:42</span>
					</div>
					<h3 class="line-clamp-1 text-sm font-semibold">Эхо в коридоре</h3>
					<Progress value={42} aria-label="Прогресс главы" class="h-1.5" />
					<div class="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
						<span>7:51 / 18:42</span>
						<Badge variant="secondary" class="h-4 px-1.5 text-[10px]">42%</Badge>
					</div>
				</div>
			</div>
		{:else if kind === 'donor'}
			<div class="space-y-3 p-4">
				<div class="flex items-center gap-3">
					<UserAvatar name="Анна Ковалёва" premium size={44} decorative />
					<div class="min-w-0 flex-1">
						<div class="flex items-center gap-1">
							<Crown class="h-3.5 w-3.5 shrink-0 text-warning-500" />
							<p class="truncate text-sm font-bold">Анна Ковалёва</p>
						</div>
						<p class="text-[11px] text-muted-foreground">12 донатов · #3</p>
					</div>
				</div>
				<div
					class="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2"
				>
					<span class="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
						><Heart class="h-3.5 w-3.5 text-rose-500" />Вклад</span
					>
					<Badge variant="secondary" class="font-mono text-xs font-bold">2 400 ₽</Badge>
				</div>
			</div>
		{:else if kind === 'benefit'}
			<div class="space-y-3 p-4">
				<div class="flex items-center justify-between gap-2">
					<div
						class="flex h-10 w-10 items-center justify-center rounded-xl bg-success-500/10 text-success-500 shadow-xs"
					>
						<MessageCircle class="h-5 w-5" />
					</div>
					<Badge variant="secondary" class="text-[10px]">Подписка</Badge>
				</div>
				<div>
					<h3 class="text-sm font-semibold">Закрытый чат</h3>
					<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
						Обсуждение глав, спойлеры под замком и общение с автором.
					</p>
				</div>
			</div>
		{:else if kind === 'listening'}
			<div class="space-y-2 p-4">
				<div class="flex items-center gap-3">
					<div
						class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
					>
						<Headphones class="h-5 w-5" />
					</div>
					<div class="min-w-0 flex-1">
						<h3 class="line-clamp-1 text-sm font-semibold">Эхо в коридоре</h3>
						<p class="truncate text-[11px] text-muted-foreground">Хроники Тишины · Том 1</p>
					</div>
				</div>
				<Progress value={64} aria-label="Прогресс прослушивания" class="h-1.5" />
				<div class="flex items-center justify-between text-[10px] text-muted-foreground">
					<span class="inline-flex items-center gap-1"><Clock class="h-3 w-3" />сегодня, 21:14</span
					>
					<span class="font-mono">11:58 / 18:42</span>
				</div>
			</div>
		{:else if kind === 'error'}
			<div class="space-y-2 p-3.5">
				<div class="flex flex-wrap items-center gap-1.5">
					<Badge variant="destructive" class="h-4 px-1.5 font-mono text-[10px]">SERVER</Badge>
					<Badge variant="outline" class="h-4 px-1.5 font-mono text-[10px]">500</Badge>
					<Badge variant="outline" class="h-4 px-1.5 font-mono text-[10px]">x12</Badge>
				</div>
				<p class="line-clamp-2 text-xs leading-snug font-semibold">
					TypeError: cannot read properties of undefined
				</p>
				<p class="line-clamp-2 text-[11px] break-all text-muted-foreground">
					/api/books · последний раз 21:14
				</p>
				<div class="flex items-center gap-1.5 pt-1">
					<Button
						type="button"
						size="sm"
						variant="outline"
						class="h-7 gap-1 px-2 text-[11px]"
						{disabled}
					>
						<CheckCircle2 class="h-3 w-3" />Решено
					</Button>
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						class="h-7 w-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
						aria-label="Удалить запись"
						{disabled}
					>
						<Trash2 class="h-3.5 w-3.5" />
					</Button>
				</div>
			</div>
		{:else}
			<div class="space-y-2.5 p-3.5">
				<div class="flex items-start justify-between gap-2">
					<div class="min-w-0">
						<h3 class="line-clamp-1 text-sm font-semibold">Хроники Тишины · Том 1</h3>
						<p class="line-clamp-1 text-[11px] text-muted-foreground">Глава 7: Эхо в коридоре</p>
					</div>
					<Badge variant="secondary" class="h-4 shrink-0 px-1.5 text-[10px]">На проверке</Badge>
				</div>
				<div class="flex items-center gap-2 rounded-lg border bg-muted/20 px-2.5 py-2">
					<Button
						type="button"
						size="icon-sm"
						variant="secondary"
						class="h-7 w-7 rounded-full"
						aria-label="Прослушать фрагмент"
						{disabled}
					>
						<Play class="ml-0.5 h-3 w-3 fill-current" />
					</Button>
					<div class="min-w-0 flex-1">
						<p class="line-clamp-1 text-xs font-medium">Стук в двери</p>
						<p class="font-mono text-[10px] text-muted-foreground">00:04:18 · от Анны К.</p>
					</div>
				</div>
				<div class="flex items-center gap-1.5">
					<Button type="button" size="sm" class="h-7 gap-1 px-2 text-[11px]" {disabled}>
						<Check class="h-3 w-3" />Одобрить
					</Button>
					<Button
						type="button"
						size="sm"
						variant="outline"
						class="h-7 gap-1 px-2 text-[11px]"
						{disabled}
					>
						<X class="h-3 w-3" />Отклонить
					</Button>
				</div>
			</div>
		{/if}
	</Card>
{/if}
