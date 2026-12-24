<script lang="ts">
	import ConfirmDeleteForm from '$lib/features/admin/ui/ConfirmDeleteForm.svelte';
	import type { AdminVolume } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		volume: AdminVolume;
		onDeleted: () => void;
		onError: (message: string) => void;
	}

	let { volume, onDeleted, onError }: Props = $props();
</script>

<div
	class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3"
>
	<div>
		<p class="text-sm font-medium">{adminStrings.volumeDeleteTitle}</p>
		<p class="mt-0.5 text-xs text-muted-foreground">
			{adminStrings.volumeDeleteHint}
		</p>
	</div>
	<ConfirmDeleteForm
		id={volume.id}
		action="?/volumeDelete"
		title={adminStrings.volumeDeleteConfirmTitlePrefix +
			volume.title +
			adminStrings.volumeDeleteConfirmTitleSuffix}
		description={adminStrings.volumeDeleteConfirmDesc}
		text={adminStrings.volumeDeleteBtn}
		requireConfirmation
		confirmationDescription={adminStrings.volumeDeleteModalDesc}
		checkboxName="deleteFiles"
		checkboxLabel={adminStrings.volumeDeleteFilesLabel}
		checkboxDescription={adminStrings.volumeDeleteFilesDesc}
		{onDeleted}
		{onError}
	/>
</div>
