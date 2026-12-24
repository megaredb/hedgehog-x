<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
</script>

<header class="flex flex-wrap items-start justify-between gap-3">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">Уведомления пользователям</h1>
		<p class="mt-1 max-w-2xl text-sm text-muted-foreground">
			Уведомления «Обновления» создаются автоматически при публикации главы. Здесь можно отправлять
			важные уведомления «Платежи» и «Системное», а также примеры и удалять рассылки.
		</p>
	</div>
	<Button href="/notifications" variant="outline" size="sm">Мои уведомления →</Button>
</header>
