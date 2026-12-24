<script lang="ts">
	import { CheckCircle2, Download, Play, Share2 } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import BookCoverPreview from './BookCoverPreview.svelte';
	import BookStatsPreview from './BookStatsPreview.svelte';
	import BookTitlePreview from './BookTitlePreview.svelte';
</script>

<div class="flex flex-col gap-4 sm:flex-row">
	<BookCoverPreview />
	<div class="min-w-0 flex-1">
		<div class="flex flex-wrap items-center gap-1.5">
			<Badge>Озвучено</Badge>
			<Badge variant="secondary" class="gap-1">
				<CheckCircle2 class="size-3" /> В наличии
			</Badge>
		</div>
		<div class="mt-2">
			<BookTitlePreview />
		</div>
		<div class="mt-3">
			<BookStatsPreview />
		</div>
		<p class="mt-3 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
			Легендарная история о пленнике игрового мира, который становится повелителем гробницы Назарик.
		</p>
		<div class="mt-3 flex flex-wrap gap-1.5">
			<Button size="sm"><Play class="size-3.5" /> Слушать</Button>
			<Button variant="outline" size="sm"><Download class="size-3.5" /> Скачать</Button>
			<Button variant="outline" size="sm"><Share2 class="size-3.5" /> Поделиться</Button>
		</div>
	</div>
</div>
