<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Button } from '$lib/shared/ui/button';
	import { Sparkles } from '@lucide/svelte';
	import type { NotificationAudience } from '$lib/entities/notification';

	let {
		exampleKey,
		title,
		body,
		target,
		userId,
		disabled,
		enhance: exampleEnhance
	}: {
		exampleKey: string;
		title: string;
		body: string;
		target: NotificationAudience | 'specific';
		userId: string;
		disabled: boolean;
		enhance: SubmitFunction;
	} = $props();
</script>

<div class="rounded-lg border border-border/50 bg-muted/20 p-3">
	<p class="text-xs font-medium">{title}</p>
	<p class="mt-1 text-[11px] text-muted-foreground">{body}</p>
</div>
<form method="POST" action="?/sendExample" use:enhance={exampleEnhance}>
	<input type="hidden" name="exampleKey" value={exampleKey} />
	<input type="hidden" name="target" value={target} />
	{#if target === 'specific'}
		<input type="hidden" name="userId" value={userId} />
	{/if}
	<Button type="submit" size="sm" variant="outline" class="gap-2" {disabled}>
		<Sparkles class="h-3.5 w-3.5" /> Отправить пример
	</Button>
</form>
