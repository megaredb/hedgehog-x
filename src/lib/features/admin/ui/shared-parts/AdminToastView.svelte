<script lang="ts">
	import { X } from '@lucide/svelte';
	import { Alert } from '$lib/shared/ui/alert';
	import { adminStrings } from '$lib/shared/constants';
	import type { AdminToastMessage } from './admin-toast-controller';

	interface Props {
		toast: AdminToastMessage | null;
		onDismiss: () => void;
	}

	let { toast, onDismiss }: Props = $props();
</script>

{#snippet dismissAction()}
	<button
		type="button"
		class="shrink-0 rounded-md p-0.5 text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		aria-label={adminStrings.hideNotificationAria}
		onclick={onDismiss}
	>
		<X class="h-3.5 w-3.5" />
	</button>
{/snippet}

{#if toast}
	<div class="fixed right-4 bottom-4 z-[160] max-w-sm">
		<Alert
			variant={toast.kind === 'error' ? 'error' : 'success'}
			title={toast.text}
			action={dismissAction}
			class="items-center bg-background pr-2 shadow-lg"
		/>
	</div>
{/if}
