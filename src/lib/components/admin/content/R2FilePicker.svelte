<script lang="ts">
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import MediaLibraryBrowser from '$lib/components/admin/media/MediaLibraryBrowser.svelte';
	import type { MediaLibraryFile, MediaType } from '$lib/server/storage/r2';
	import strings from '$lib/constants/strings';

	interface Props {
		open?: boolean;
		type: MediaType;
		multiple?: boolean;
		defaultFolder?: string;
		bookId?: string | null;
		volumeId?: string | null;
		onSelect: (file: MediaLibraryFile) => void;
		onSelectMany?: (files: MediaLibraryFile[]) => void;
	}

	let {
		open = $bindable(false),
		type,
		multiple = false,
		defaultFolder = '',
		bookId = null,
		volumeId = null,
		onSelect,
		onSelectMany
	}: Props = $props();

	const title = $derived(
		type === 'image'
			? strings.admin.r2PickImageTitle
			: type === 'audio'
				? strings.admin.r2PickAudioTitle
				: type === 'video'
					? strings.admin.r2PickVideoTitle
					: strings.admin.r2PickDocumentTitle
	);

	function handleSelect(file: MediaLibraryFile) {
		onSelect(file);
		open = false;
	}

	function handleSelectMany(files: MediaLibraryFile[]) {
		if (onSelectMany) {
			onSelectMany(files);
		} else if (files[0]) {
			onSelect(files[0]);
		}
		open = false;
	}
</script>

<BaseModal bind:open {title} description={strings.admin.r2ModalDesc} widthClass="sm:max-w-5xl">
	{#if open}
		<MediaLibraryBrowser
			mode="pick"
			lockedType={type}
			{multiple}
			{defaultFolder}
			{bookId}
			{volumeId}
			onSelect={handleSelect}
			onSelectMany={handleSelectMany}
		/>
	{/if}
</BaseModal>
