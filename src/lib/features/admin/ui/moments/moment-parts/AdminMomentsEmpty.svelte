<script lang="ts">
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { Clock } from '@lucide/svelte';
</script>

<Card>
	<CardContent class="flex flex-col items-center gap-2 py-14 text-center">
		<Clock class="h-8 w-8 text-muted-foreground/60" />
		<p class="text-sm font-medium">Предложений в этом разделе нет</p>
		<p class="text-xs text-muted-foreground">
			Включите приём таймкодов в разделе «Сайт → Настройки», чтобы участники могли отправлять
			предложения.
		</p>
	</CardContent>
</Card>
