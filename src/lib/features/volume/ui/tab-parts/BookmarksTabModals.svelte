<script lang="ts">
	import { resolve } from '$app/paths';
	import { Crown } from '@lucide/svelte';
	import BookmarkEditorModal from '$lib/features/bookmarks/ui/BookmarkEditorModal.svelte';
	import type { BookmarkModals } from '$lib/features/bookmarks/model/bookmark-modals.svelte';
	import type { SharedClipsController } from '$lib/features/services';
	import type { OfflineBookmark } from '$lib/features/offline-db';
	import { BaseModal, ConfirmModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		modals: BookmarkModals<OfflineBookmark>;
		clips: SharedClipsController;
	}

	let { modals, clips }: Props = $props();
</script>

<BookmarkEditorModal
	bind:open={modals.isEditModalOpen}
	mode="edit"
	target={modals.editTarget}
	saving={modals.isSavingEdit}
	onSave={modals.saveEdit}
	onClose={() => modals.closeEdit()}
/>

<ConfirmModal
	bind:open={modals.isDeleteModalOpen}
	title={strings.bookmarks.deleteConfirmTitle}
	description={strings.volume.deleteBookmarkLocalSyncDesc}
	confirmLabel={strings.common.delete}
	destructive
	onCancel={() => modals.closeDelete()}
	onConfirm={modals.confirmDelete}
/>

<BaseModal
	bind:open={clips.errorModalOpen}
	title={clips.needsSub
		? strings.bookmarks.subscriptionFeatureTitle
		: strings.bookmarks.shareFailedTitle}
	description={clips.errorText}
	widthClass="sm:max-w-sm"
>
	{#snippet footer()}
		<Button variant="outline" onclick={() => (clips.errorModalOpen = false)}
			>{strings.common.close}</Button
		>
		{#if clips.needsSub}
			<Button href={resolve('/subscription')} class="gap-1.5">
				<Crown class="h-4 w-4" />
				<span>{strings.bookmarks.subscribeBtn}</span>
			</Button>
		{/if}
	{/snippet}
</BaseModal>
