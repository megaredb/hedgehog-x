<script lang="ts">
	import { BookCheck, Clock } from '@lucide/svelte';
	import { volumeCompletionStatusCopy, type VolumeCompletionStatus } from './volumeCompletionModel';

	interface Props {
		status: VolumeCompletionStatus;
	}

	let { status }: Props = $props();

	const copy = $derived(volumeCompletionStatusCopy(status));
</script>

<div class="flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/30 p-4">
	{#if status === 'released'}
		<BookCheck class="h-8 w-8 shrink-0 text-success-500" />
	{:else}
		<Clock class="h-8 w-8 shrink-0 text-warning-500" />
	{/if}
	<div>
		<h4 class="text-sm font-semibold">{copy.title}</h4>
		<p class="text-xs text-muted-foreground">{copy.description}</p>
	</div>
</div>
