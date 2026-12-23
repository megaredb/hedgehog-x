<script lang="ts">
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import MediaLibraryBrowser from '$lib/components/admin/media/MediaLibraryBrowser.svelte';
	import type { MediaLibraryFile, MediaType } from '$lib/types/media-library';
	import adminStrings from '$lib/constants/strings-admin';

	interface Props {
		open?: boolean;
		type: MediaType | 'all';
		title?: string;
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
		title: titleOverride = '',
		multiple = false,
		defaultFolder = '',
		bookId = null,
		volumeId = null,
		onSelect,
		onSelectMany
	}: Props = $props();

	const computedTitle = $derived(
		type === 'all'
			? 'Выбрать файлы из R2'
			: type === 'image'
				? adminStrings.r2PickImageTitle
				: type === 'audio'
					? adminStrings.r2PickAudioTitle
					: type === 'video'
						? adminStrings.r2PickVideoTitle
						: adminStrings.r2PickDocumentTitle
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

<BaseModal
	bind:open
	title={titleOverride || computedTitle}
	description={adminStrings.r2ModalDesc}
	widthClass="sm:max-w-5xl"
>
	{#if open}
		<MediaLibraryBrowser
			mode="pick"
			lockedType={type === 'all' ? null : type}
			{multiple}
			{defaultFolder}
			{bookId}
			{volumeId}
			onSelect={handleSelect}
			onSelectMany={handleSelectMany}
		/>
	{/if}
</BaseModal>
