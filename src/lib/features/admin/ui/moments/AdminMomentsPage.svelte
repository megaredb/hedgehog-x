<script lang="ts">
	import type { AdminMomentsPageData } from '$lib/server/admin-moments-page';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		AdminMomentsEmpty,
		AdminMomentsHeader,
		MomentPreviewState,
		MomentSubmissionCard,
		type MomentStatus
	} from './moment-parts';

	let { data }: { data: AdminMomentsPageData & { isFullAdmin: boolean } } = $props();

	const preview = new MomentPreviewState();

	function switchStatus(status: MomentStatus) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${resolve('/admin/moments')}?status=${status}`);
	}
</script>

<svelte:head>
	<title>{adminTitle(adminStrings.momentsTitle)}</title>
</svelte:head>

<div class="space-y-6">
	<AdminMomentsHeader
		status={data.status}
		pendingCount={data.pendingCount}
		onStatusChange={switchStatus}
	/>

	{#if data.submissions.length === 0}
		<AdminMomentsEmpty />
	{:else}
		<div class="space-y-4">
			{#each data.submissions as sub (sub.id)}
				<MomentSubmissionCard submission={sub} isFullAdmin={data.isFullAdmin} {preview} />
			{/each}
		</div>
	{/if}
</div>
