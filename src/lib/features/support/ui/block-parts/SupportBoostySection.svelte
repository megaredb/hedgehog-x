<script lang="ts">
	import { BoostyIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';
	import BoostySupportCard from '../BoostySupportCard.svelte';

	let {
		title,
		description,
		caption,
		onOpen
	}: { title: string; description: string; caption: string; onOpen: () => void } = $props();
</script>

<section class="min-w-0">
	<div class="mb-3 flex items-center gap-2">
		<BoostyIcon class="h-5 w-5 text-orange-500" size={20} />
		{#if title.trim()}
			<h2 class="truncate text-base font-semibold">{title}</h2>
		{/if}
	</div>
	<button
		type="button"
		data-guide="boosty-support-open"
		onclick={onOpen}
		class="group block w-full text-left transition hover:brightness-105"
	>
		<span class="sr-only">{strings.support.openBoostyAria}</span>
		<BoostySupportCard {title} {description} {caption} />
	</button>
</section>
