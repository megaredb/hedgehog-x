<script lang="ts">
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { AdminToastView } from '$lib/features/admin/ui/shared-parts';

	const toast = $derived(adminToast.current);
</script>

<AdminToastView {toast} onDismiss={() => adminToast.dismiss()} />
