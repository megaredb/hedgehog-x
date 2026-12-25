<script lang="ts">
	import { page } from '$app/state';
	import { AdminShell } from '$lib/features/admin/ui/shell-parts';

	let { data, children } = $props();
</script>

<AdminShell
	pendingMomentsCount={data.pendingMomentsCount ?? 0}
	pathname={page.url.pathname}
	form={page.form}
>
	{@render children()}
</AdminShell>
