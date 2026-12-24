<script lang="ts">
	import { Pause, SkipBack, SkipForward, Volume2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
</script>

<div class="rounded-xl border border-border bg-card px-3 py-2 shadow-sm">
	<div class="flex items-center gap-2.5">
		<img src="/img/overlord.webp" alt="" class="size-9 rounded-md object-cover" />
		<div class="min-w-0 flex-1">
			<p class="truncate text-[11px] font-semibold">Глава 2 · Гильдия искателей</p>
			<p class="truncate text-[10px] text-muted-foreground">Overlord. Том 1</p>
		</div>
		<Button variant="ghost" size="icon-xs" aria-label="Предыдущая глава">
			<SkipBack class="size-3.5" />
		</Button>
		<Button size="icon-sm" aria-label="Пауза">
			<Pause class="size-4" />
		</Button>
		<Button variant="ghost" size="icon-xs" aria-label="Следующая глава">
			<SkipForward class="size-3.5" />
		</Button>
		<Volume2 class="hidden size-3.5 text-muted-foreground sm:block" />
	</div>
	<div class="mt-2 h-1 overflow-hidden rounded-full bg-muted">
		<div class="h-full w-[38%] rounded-full bg-primary"></div>
	</div>
</div>
