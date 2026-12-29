<script lang="ts">
	import { BaseModal } from '$lib/shared/ui/overlay';
	import VolumeForm from '$lib/features/admin/ui/content/VolumeForm.svelte';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		bookId: string;
		bookTitle: string;
		onClose: () => void;
		onSaved: (volumeId: string) => void;
	}

	let { bookId, bookTitle, onClose, onSaved }: Props = $props();
	let open = $state(true);

	function close() {
		open = false;
		onClose();
	}
</script>

<BaseModal
	bind:open
	title={adminStrings.newVolumeTitle}
	description={bookTitle}
	widthClass="sm:max-w-2xl"
	onClose={close}
>
	<div class="min-h-0 pr-1">
		<VolumeForm
			{bookId}
			onSaved={(volumeId) => {
				open = false;
				onSaved(volumeId);
			}}
		/>
	</div>
</BaseModal>
