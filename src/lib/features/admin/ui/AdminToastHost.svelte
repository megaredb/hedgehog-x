<script lang="ts">
	import { CircleCheck, TriangleAlert, X } from '@lucide/svelte';
	import { cn } from '$lib/shared/lib/utils';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { adminStrings } from '$lib/shared/constants';

	const toast = $derived(adminToast.current);
</script>

{#if toast}
	<div
		class={cn(
			'fixed right-4 bottom-4 z-[160] flex max-w-sm items-start gap-2 rounded-xl border bg-background p-3 text-sm shadow-lg',
			toast.kind === 'error'
				? 'border-destructive/30 text-destructive'
				: 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
		)}
		role={toast.kind === 'error' ? 'alert' : 'status'}
	>
		{#if toast.kind === 'error'}
			<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
		{:else}
			<CircleCheck class="mt-0.5 h-4 w-4 shrink-0" />
		{/if}
		<p class="min-w-0 flex-1">{toast.text}</p>
		<button
			type="button"
			class="shrink-0 rounded-md p-0.5 text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground"
			aria-label={adminStrings.hideNotificationAria}
			onclick={() => adminToast.dismiss()}
		>
			<X class="h-3.5 w-3.5" />
		</button>
	</div>
{/if}
