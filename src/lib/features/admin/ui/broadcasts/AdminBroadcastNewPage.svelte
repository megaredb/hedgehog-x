<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { ArrowLeft, Radio } from '@lucide/svelte';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import type { AdminBroadcastsNewPageData } from '$lib/server/admin-broadcasts-new-page';
	import { AdminBroadcastCreateCard, broadcastFormError } from './broadcast-parts';

	let { data }: { data: AdminBroadcastsNewPageData } = $props();

	const formError = $derived(broadcastFormError(page.form));
</script>

<svelte:head><title>{adminTitle(adminStrings.broadcastsNewBtn)}</title></svelte:head>

<div class="space-y-6">
	<a
		href={resolve('/admin/broadcasts')}
		class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
	>
		<ArrowLeft class="h-3.5 w-3.5" />
		{adminStrings.broadcastsBackToList}
	</a>
	<PageHeader
		title={adminStrings.broadcastsNewBtn}
		icon={Radio}
		class="[&_h1]:text-4xl [&_h1]:font-extrabold [&_h1]:tracking-[-0.045em] md:[&_h1]:text-5xl"
	/>
	<AdminBroadcastCreateCard library={data.library} {formError} />
</div>
