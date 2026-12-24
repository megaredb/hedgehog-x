<script lang="ts">
	import { Bookmark, Play } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';

	const bookmarks = [
		{
			id: 'b1',
			chapter: 'Глава 2 · Гильдия искателей',
			time: '05:14',
			note: 'Первое упоминание о Момонге'
		},
		{ id: 'b2', chapter: 'Глава 4 · Девять миров', time: '12:40', note: 'Карта мира' }
	];
</script>

<div class="space-y-2">
	{#each bookmarks as bookmark (bookmark.id)}
		<div class="flex items-start gap-2.5 rounded-xl border border-border/60 bg-card p-2.5">
			<span
				class="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
			>
				<Bookmark class="size-3.5" />
			</span>
			<div class="min-w-0 flex-1">
				<p class="truncate text-xs font-semibold">{bookmark.chapter}</p>
				<p class="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{bookmark.note}</p>
			</div>
			<div class="flex shrink-0 flex-col items-end gap-1">
				<Badge variant="secondary" class="tabular-nums">{bookmark.time}</Badge>
				<Button variant="ghost" size="icon-xs" aria-label="Слушать с закладки">
					<Play class="size-3" />
				</Button>
			</div>
		</div>
	{/each}
	<p class="text-[10px] leading-relaxed text-muted-foreground">
		Клик по закладке в живом виджете перематывает плеер; здесь — mock-строки без audioStore.
	</p>
</div>
