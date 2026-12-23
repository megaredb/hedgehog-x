<script lang="ts">
	import Page from '$lib/features/admin/ui/users/AdminUserIntegrationsPage.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<Page {data} {form} />
