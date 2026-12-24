<script lang="ts">
	import { MessageSquare } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';

	const messages = [
		{
			id: 'm1',
			author: 'Айнез',
			text: 'Отличная глава — наконец-то появился Момонга!',
			time: '12:04'
		},
		{ id: 'm2', author: 'Таня', text: 'Жду следующую часть.', time: '12:31' }
	];
</script>

<div class="space-y-2">
	<div class="flex items-center gap-1.5 text-xs font-semibold">
		<MessageSquare class="size-4 text-primary" /> Обсуждение главы
		<Badge variant="secondary">2</Badge>
	</div>
	{#each messages as message (message.id)}
		<div class="rounded-xl rounded-tl-sm border border-border/60 bg-card px-3 py-2">
			<div class="flex items-baseline justify-between gap-2">
				<span class="text-[11px] font-semibold">{message.author}</span>
				<span class="text-[10px] text-muted-foreground tabular-nums">{message.time}</span>
			</div>
			<p class="mt-0.5 text-xs text-muted-foreground">{message.text}</p>
		</div>
	{/each}
	<p class="text-[10px] leading-relaxed text-muted-foreground">
		В живом виджете — TelegramComments; здесь безопасная заглушка без внешнего iframe.
	</p>
</div>
