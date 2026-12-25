<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { Bell } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
</script>

<Card class="gap-0 p-5 sm:p-6">
	<div class="flex items-start gap-3">
		<div
			class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
		>
			<Bell class="h-5 w-5" />
		</div>
		<div>
			<h2 class="text-base font-semibold">Уведомления</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				Войдите в аккаунт, чтобы настроить push-уведомления и сообщения о новых главах.
			</p>
			<Button href="/auth?from=%2Fsettings%3Fsection%3Dnotifications" class="mt-4" size="sm">
				Войти
			</Button>
		</div>
	</div>
</Card>
