<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';

	let { children }: { children: Snippet } = $props();
</script>

<Card>
	<CardHeader>
		<CardTitle class="text-base">Библиотека файлов</CardTitle>
		<CardDescription>
			Новые загрузки автоматически группируются по смысловым папкам и не дублируются. Нажмите
			«Синхронизировать R2», чтобы проиндексировать существующие объекты в базу данных.
		</CardDescription>
	</CardHeader>
	<CardContent>
		{@render children()}
	</CardContent>
</Card>
