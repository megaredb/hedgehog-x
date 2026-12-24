<script lang="ts">
	import { MessageSquare } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { Button } from '$lib/shared/ui/button';
	import { Empty } from '$lib/shared/ui/empty';
	import { strings } from '$lib/shared/constants';

	interface Props {
		hasActiveFilters: boolean;
	}

	let { hasActiveFilters }: Props = $props();
</script>

<Empty class="gap-0 rounded-2xl border border-dashed border-border/60 bg-card p-10 text-center">
	<MessageSquare class="mx-auto size-8 text-muted-foreground/60" />
	<p class="mt-3 text-base font-medium">
		{hasActiveFilters ? strings.profileMoments.noResultsTitle : strings.profileMoments.emptyTitle}
	</p>
	<p class="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
		{hasActiveFilters
			? strings.profileMoments.noResultsDescription
			: strings.profile.momentProposalsEmpty}
	</p>
	{#if hasActiveFilters}
		<div class="mt-4 flex justify-center">
			<Button href={resolve('/profile/moments')} variant="outline" size="sm">
				{strings.profileMoments.resetFilters}
			</Button>
		</div>
	{/if}
</Empty>
