<script lang="ts">
	import type { AdminMomentsPageData } from '$lib/server/admin-moments-page';
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Clock } from '@lucide/svelte';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import {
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
		<Empty>
			<EmptyMedia variant="icon"><Clock class="h-8 w-8" aria-hidden="true" /></EmptyMedia>
			<EmptyHeader>
				<EmptyTitle>Предложений в этом разделе нет</EmptyTitle>
				<EmptyDescription>
					Включите приём таймкодов в разделе «Сайт → Настройки», чтобы участники могли отправлять
					предложения.
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	{:else}
		<div class="space-y-4">
			{#each data.submissions as sub (sub.id)}
				<MomentSubmissionCard submission={sub} isFullAdmin={data.isFullAdmin} {preview} />
			{/each}
		</div>
	{/if}
</div>
