<script lang="ts">
	import BookmarkEditorModal, {
		type BookmarkEditorTarget,
		type BookmarkSavePayload
	} from '$lib/features/bookmarks/ui/BookmarkEditorModal.svelte';

	interface Props {
		open?: boolean;
		target: BookmarkEditorTarget | null;
		saving?: boolean;
		saved?: boolean;
		onSave: (payload: BookmarkSavePayload) => void | Promise<void>;
		onClose?: () => void;
	}

	let {
		open = $bindable(false),
		target,
		saving = false,
		saved = false,
		onSave,
		onClose
	}: Props = $props();
</script>

<BookmarkEditorModal bind:open mode="create" {target} {saving} {saved} {onSave} {onClose} />
