<script lang="ts">
	import type { AdminMediaPageData } from '$lib/server/admin-media-page';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import {
		MediaLibrarySection,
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
	<PageHeader title="Медиатека R2">
		<Badge variant={data.hasR2 ? 'default' : 'secondary'}>
			{data.hasR2 ? 'Cloudflare R2' : 'Локальный fallback'}
		</Badge>
		{#if !data.deleteAllowed}
			<Badge variant="outline">R2_ALLOW_DELETE=false</Badge>
		{/if}
	</PageHeader>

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
