<script lang="ts">
	import { page } from '$app/state';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import type { AdminBroadcastsNewPageData } from '$lib/server/admin-broadcasts-new-page';
	import {
		AdminBroadcastCreateCard,
		AdminBroadcastNewHeader,
		broadcastFormError
	} from './broadcast-parts';

	let { data }: { data: AdminBroadcastsNewPageData } = $props();

	const formError = $derived(broadcastFormError(page.form));
</script>

<svelte:head><title>{adminTitle(adminStrings.broadcastsNewBtn)}</title></svelte:head>

<div class="space-y-6">
	<AdminBroadcastNewHeader />
	<AdminBroadcastCreateCard library={data.library} {formError} />
</div>
