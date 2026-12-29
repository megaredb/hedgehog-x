<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import type { MediaLibraryFile } from '$lib/shared/types';

	interface Props {
		open?: boolean;
		file: MediaLibraryFile | null;
		pending: boolean;
		onconfirm: () => void | Promise<void>;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
	}

	let {
		open = $bindable(false),
		file,
		pending,
		onconfirm,
		modal = true,
		portalProps
	}: Props = $props();
</script>

<ConfirmModal
	bind:open
	title="Удалить файл из хранилища?"
	description={file
		? `Файл «${file.name}» (${file.key}) будет удалён без возможности восстановления.`
		: ''}
	confirmLabel={pending ? 'Удаление…' : 'Удалить'}
	cancelLabel="Отмена"
	destructive={true}
	onConfirm={onconfirm}
	onCancel={() => {
		if (!pending) open = false;
	}}
	{modal}
	{portalProps}
/>
