<script lang="ts">
	import { Heart, MessageSquare, Play } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';

	interface ChapterRow {
		number: number;
		title: string;
		duration: string;
		progress?: number;
	}

	const rows: ChapterRow[] = [
		{ number: 1, title: 'Пробуждение', duration: '24:18', progress: 100 },
		{ number: 2, title: 'Гильдия искателей', duration: '21:42', progress: 38 },
		{ number: 3, title: 'Наследие', duration: '26:05' },
		{ number: 4, title: 'Девять миров', duration: '22:51' }
	];
</script>

<div class="space-y-1.5">
	{#each rows as row (row.number)}
		<div
			class="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-2.5 py-2 {row.progress ===
			38
				? 'ring-1 ring-primary/40'
				: ''}"
		>
			<Button
				variant="ghost"
				size="icon-sm"
				class="shrink-0"
				aria-label={`Слушать главу ${row.number}`}
				title="Слушать (mock)"
			>
				<Play class="size-4" />
			</Button>
			<div class="min-w-0 flex-1">
				<div class="flex items-baseline gap-2">
					<span class="text-[10px] font-semibold text-muted-foreground tabular-nums">
						{row.number}
					</span>
					<span class="truncate text-xs font-semibold text-foreground">{row.title}</span>
				</div>
				<div class="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
					<span class="tabular-nums">{row.duration}</span>
					{#if row.progress !== undefined}
						<span aria-hidden="true">·</span>
						<span>{row.progress === 100 ? 'Прослушано' : row.progress + '%'}</span>
					{/if}
				</div>
			</div>
			<Button variant="ghost" size="icon-xs" aria-label="Нравится" title="Лайк (mock)">
				<Heart class="size-3.5" />
			</Button>
			<Button variant="ghost" size="icon-xs" aria-label="Комментарии" title="Комментарии (mock)">
				<MessageSquare class="size-3.5" />
			</Button>
		</div>
	{/each}
</div>
