<script lang="ts">
	import type { OfflineIllustration } from '$lib/features/offline-db';
	import IllustrationCard from './IllustrationCard.svelte';
	import type { IllustrationGroupView } from './illustrations-view';

	interface Props {
		group: IllustrationGroupView;
		canSubmitTimecodes: boolean;
		canProposeTimecode: boolean;
		onOpen: (illustration: OfflineIllustration) => void;
		onProposeTimecode: (event: MouseEvent, illustration: OfflineIllustration) => void;
	}

	let { group, canSubmitTimecodes, canProposeTimecode, onOpen, onProposeTimecode }: Props =
		$props();
</script>

<section>
	<h3 class="mb-3 text-sm font-semibold text-foreground">{group.title}</h3>
	<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
		{#each group.items as item (item.illustration.id)}
			<IllustrationCard
				illustration={item.illustration}
				locked={item.locked}
				lockLabel={item.lockLabel}
				moments={item.moments}
				{canSubmitTimecodes}
				{canProposeTimecode}
				onOpen={() => onOpen(item.illustration)}
				onProposeTimecode={(event) => onProposeTimecode(event, item.illustration)}
			/>
		{/each}
	</div>
</section>
