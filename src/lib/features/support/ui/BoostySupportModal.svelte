<script lang="ts">
	import { DEFAULT_BOOSTY_URL } from '$lib/shared/types';
	import { BoostySupportBody, SupportSheetModal, boostySupportView } from './modal-parts';

	let {
		open = $bindable(false),
		title = 'Boosty',
		description = '',
		boostyUrl = DEFAULT_BOOSTY_URL
	}: { open?: boolean; title?: string; description?: string; boostyUrl?: string } = $props();

	const view = $derived(boostySupportView({ title, description, boostyUrl }));
</script>

<SupportSheetModal bind:open background="var(--gradient-support-boosty-modal)">
	<BoostySupportBody
		displayTitle={view.displayTitle}
		description={view.description}
		subscribeUrl={view.subscribeUrl}
		donateUrl={view.donateUrl}
	/>
</SupportSheetModal>
