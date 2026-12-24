<script lang="ts">
	import AdminUsersPage from '$lib/features/admin/ui/users/AdminUsersPage.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<AdminUsersPage {data} {form} />
