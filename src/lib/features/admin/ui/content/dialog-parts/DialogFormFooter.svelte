<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import { strings } from '$lib/shared/constants';

	interface Props {
		editing: boolean;
		dirty: boolean;
		pending: boolean;
		justSaved?: boolean;
		submitLabel: string;
		pendingLabel: string;
		onClose: () => void;
		cancelLabel?: string;
		closeLabel?: string;
	}

	let {
		editing,
		dirty,
		pending,
		justSaved = false,
		submitLabel,
		pendingLabel,
		onClose,
		cancelLabel = strings.common.cancel,
		closeLabel = strings.common.close
	}: Props = $props();
</script>

{#if editing}
	<AdminFormSaveBar {dirty} {pending} {justSaved}>
		{#snippet extraActions()}
			<Button type="button" variant="outline" size="sm" onclick={onClose}>
				{closeLabel}
			</Button>
		{/snippet}
	</AdminFormSaveBar>
{:else}
	<div class="flex items-center gap-2 pt-1">
		<Button type="submit" class="flex-1" loading={pending} disabled={pending}>
			{pending ? pendingLabel : submitLabel}
		</Button>
		<Button type="button" variant="outline" onclick={onClose}>
			{cancelLabel}
		</Button>
	</div>
{/if}
