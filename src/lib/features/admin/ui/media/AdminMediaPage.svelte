<script lang="ts">
	import type { AdminMediaPageData } from '$lib/server/admin-media-page';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import {
		MediaLibrarySection,
		MediaPageHeader,
		MediaUnavailableCard
	} from '$lib/features/admin/ui/media/media-parts';
	import { MediaLibraryBrowser } from '$lib/widgets/media-library-browser';
	import R2OrphanCleanupCard from './R2OrphanCleanupCard.svelte';

	type PageData = AdminMediaPageData & { isFullAdmin: boolean };

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>{adminTitle(adminStrings.mediaTitle)}</title>
</svelte:head>

<div class="space-y-6">
	<MediaPageHeader hasR2={data.hasR2} deleteAllowed={data.deleteAllowed} />

	<MediaUnavailableCard count={data.unavailableMediaCount} entries={data.unavailableMedia} />

	<MediaLibrarySection>
		<MediaLibraryBrowser
			mode="manage"
			isFullAdmin={data.isFullAdmin}
			deleteAllowed={data.deleteAllowed}
		/>
	</MediaLibrarySection>

	{#if data.isFullAdmin}
		<R2OrphanCleanupCard defaultScope="all" allowScopeSwitch={true} />
	{/if}
</div>
