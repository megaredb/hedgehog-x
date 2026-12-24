<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
</script>

<div class="flex flex-wrap items-start justify-between gap-3">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">Реакции, стикеры и GIF</h1>
		<p class="mt-1 text-sm text-muted-foreground">
			Реакции и медиа для чата трансляций. Файлы загружаются в R2, всё это можно скрыть или удалить
			без перезапуска.
		</p>
	</div>
	<Button href="/admin/broadcasts" variant="outline" size="sm">← К трансляциям</Button>
</div>
