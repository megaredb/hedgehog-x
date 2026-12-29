<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import type { SettingsStorageController } from '../settings-storage-controller.svelte';
	import type { SettingsSyncController } from '../settings-sync-controller.svelte';

	let {
		storage,
		sync
	}: {
		storage: SettingsStorageController;
		sync: SettingsSyncController;
	} = $props();
</script>

<!-- Resume PWA caching in forced offline mode -->
<ConfirmModal
	bind:open={storage.isOfflineResumeModalOpen}
	title={strings.settings.resumeOfflineModalTitle}
	description={strings.settings.resumeOfflineModalDesc}
	confirmLabel={strings.settings.resumeOfflineModalConfirm}
	cancelLabel={strings.common.cancel}
	onConfirm={storage.handleConfirmOfflineResume}
	onCancel={storage.closeOfflineResumeModal}
/>

<!-- Cache clear confirmation modal -->
<ConfirmModal
	bind:open={storage.isClearModalOpen}
	title={strings.settings.clearCacheModalTitle}
	description={strings.settings.clearCacheModalDesc}
	confirmLabel={strings.settings.clearCacheModalConfirm}
	cancelLabel={strings.common.cancel}
	confirming={storage.isClearing}
	onConfirm={storage.handleConfirmClearCache}
	onCancel={storage.closeClearModal}
/>

<ConfirmModal
	bind:open={sync.isClearQueueModalOpen}
	title="Очистить очередь синхронизации?"
	description="Неотправленные локальные изменения из очереди будут удалены без отправки на сервер."
	confirmLabel="Очистить очередь"
	cancelLabel={strings.common.cancel}
	destructive={true}
	onConfirm={sync.handleConfirmClearQueue}
	onCancel={sync.closeClearQueueModal}
/>
