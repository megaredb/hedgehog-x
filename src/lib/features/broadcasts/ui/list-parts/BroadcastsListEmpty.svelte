<script lang="ts">
	import { Radio } from '@lucide/svelte';
	import { Empty } from '$lib/shared/ui/empty';
	import { strings } from '$lib/shared/constants';
	import type { BroadcastListEmptyKind } from './broadcast-list';

	interface Props {
		kind: BroadcastListEmptyKind;
	}

	let { kind }: Props = $props();

	const title = $derived(
		kind === 'search'
			? strings.broadcasts.listSearchEmptyTitle
			: kind === 'all'
				? strings.broadcasts.emptyAllTitle
				: kind === 'mine'
					? strings.broadcasts.emptyMineTitle
					: strings.broadcasts.emptyScopeTitle
	);
	const description = $derived(
		kind === 'search' ? strings.broadcasts.listSearchEmptyDesc : strings.broadcasts.emptyDescription
	);
</script>

<Empty class="gap-0 rounded-2xl border border-dashed border-border/60 bg-muted/20 p-10 text-center">
	<Radio class="h-9 w-9 text-muted-foreground/50" />
	<p class="mt-3 text-sm font-medium">{title}</p>
	<p class="mt-1 text-xs text-muted-foreground">{description}</p>
</Empty>
