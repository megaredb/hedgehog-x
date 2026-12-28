<script lang="ts">
	import { Loader2 } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/cn';
	import { Button } from '$lib/shared/ui/button';
	import FloatingNotice from './FloatingNotice.svelte';

	let {
		updating,
		onApply,
		onDismiss,
		class: className = ''
	}: { updating: boolean; onApply: () => void; onDismiss: () => void; class?: string } = $props();
</script>

<FloatingNotice
	class={cn(
		'fixed right-3 bottom-20 z-120 flex max-w-[min(92vw,360px)] items-start gap-3 p-3',
		className
	)}
	role="status"
	aria-busy={updating}
>
	<div class="min-w-0 flex-1">
		<p class="text-sm font-medium">{strings.layout.updateAvailableTitle}</p>
		<p class="mt-0.5 text-xs text-muted-foreground">
			{updating ? strings.layout.updateApplyingDesc : strings.layout.updateAvailableDesc}
		</p>
	</div>
	<Button size="sm" loading={updating} disabled={updating} onclick={onApply}>
		{#if updating}
			<Loader2 class="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
			{strings.layout.updateApplyingBtn}
		{:else}
			{strings.layout.updateAvailableBtn}
		{/if}
	</Button>
	{#if !updating}
		<button
			type="button"
			class="text-muted-foreground hover:text-foreground"
			aria-label={strings.layout.remindLaterAria}
			onclick={onDismiss}>×</button
		>
	{/if}
</FloatingNotice>
