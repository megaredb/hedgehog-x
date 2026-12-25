<script lang="ts">
	import { pageTitle, strings } from '$lib/shared/constants';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ArrowLeft, MessageSquare } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import {
		Empty,
		EmptyContent,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import { PaginationBar, buildPaginationHref } from '$lib/shared/ui/pagination';
	import { hasActiveMomentProposalFilters } from '$lib/entities/moment';
	import type { ProfileMomentsPageData } from '$lib/server/profile-moments-page';
	import MomentProposalFilters from './parts/MomentProposalFilters.svelte';
	import MomentProposalCard from './parts/MomentProposalCard.svelte';

	let { data }: { data: ProfileMomentsPageData } = $props();

	const hasActiveFilters = $derived(hasActiveMomentProposalFilters(data.query));

	function applyFilters(search: string) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- query string is appended to a resolved route
		void goto(resolve('/profile/moments') + (search ? '?' + search : ''), {
			noScroll: true,
			keepFocus: true
		});
	}

	function goToPage(nextPage: number) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved route with pagination query
		void goto(buildPaginationHref(resolve('/profile/moments'), window.location.href, nextPage), {
			noScroll: true,
			keepFocus: true
		});
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.profileMoments.pageTitle)}</title>
	<meta name="description" content={strings.profileMoments.metaDescription} />
</svelte:head>

<div class="layout-content py-6 md:py-10">
	<a
		href={resolve('/profile')}
		class="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
	>
		<ArrowLeft class="size-4" />
		{strings.profileMoments.backToProfile}
	</a>

	<div class="mt-3">
		<h1 class="text-3xl font-bold tracking-tight">{strings.profileMoments.heading}</h1>
		<p class="mt-2 max-w-2xl text-muted-foreground">{strings.profileMoments.subtitle}</p>
	</div>

	<MomentProposalFilters query={data.query} onSubmit={applyFilters} />

	<section class="mt-6">
		{#if data.items.length === 0}
			<Empty>
				<EmptyMedia variant="icon"><MessageSquare class="h-8 w-8" aria-hidden="true" /></EmptyMedia>
				<EmptyHeader>
					<EmptyTitle>
						{hasActiveFilters
							? strings.profileMoments.noResultsTitle
							: strings.profileMoments.emptyTitle}
					</EmptyTitle>
					<EmptyDescription>
						{hasActiveFilters
							? strings.profileMoments.noResultsDescription
							: strings.profile.momentProposalsEmpty}
					</EmptyDescription>
				</EmptyHeader>
				{#if hasActiveFilters}
					<EmptyContent>
						<Button href={resolve('/profile/moments')} variant="outline" size="sm">
							{strings.profileMoments.resetFilters}
						</Button>
					</EmptyContent>
				{/if}
			</Empty>
		{:else}
			<div class="flex items-center justify-between gap-3">
				<p class="text-sm text-muted-foreground">
					{strings.profileMoments.foundCount(data.items.length, data.total)}
				</p>
			</div>

			<div class="mt-3 space-y-3">
				{#each data.items as proposal (proposal.id)}
					<MomentProposalCard {proposal} />
				{/each}
			</div>

			{#if data.total > data.query.pageSize}
				<PaginationBar
					totalItems={data.total}
					page={data.page}
					pageSize={data.query.pageSize}
					onPageChange={goToPage}
				/>
			{/if}
		{/if}
	</section>
</div>
