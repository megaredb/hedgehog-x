<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import {
		orphanCleanupConfirmDescription,
		type OrphanScanResult,
		type OrphanScope
	} from './r2-orphan';

	interface Props {
		open?: boolean;
		scope: OrphanScope;
		scanResult: OrphanScanResult | null;
		onconfirm: () => void | Promise<void>;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
	}

	let {
		open = $bindable(false),
		scope,
		scanResult,
		onconfirm,
		modal = true,
		portalProps
	}: Props = $props();
</script>

<ConfirmModal
	bind:open
	title="Удалить неиспользуемые файлы?"
	description={orphanCleanupConfirmDescription(scanResult, scope)}
	confirmLabel="Удалить"
	cancelLabel="Отмена"
	destructive={true}
	onConfirm={onconfirm}
	onCancel={() => (open = false)}
	{modal}
	{portalProps}
/>
