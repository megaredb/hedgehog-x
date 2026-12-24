<script lang="ts">
	import type { SiteBenefitIcon } from '$lib/shared/types';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { SITE_BENEFIT_OPTIONS } from './benefit-icons';
	import SiteOptionButton from './SiteOptionButton.svelte';

	let { value = $bindable<SiteBenefitIcon>('sparkles') }: { value?: SiteBenefitIcon } = $props();
</script>

<div class="flex flex-wrap gap-1">
	{#each SITE_BENEFIT_OPTIONS as option (option.type)}
		{@const Icon = option.icon}
		<SiteOptionButton
			selected={value === option.type}
			label={option.label}
			onclick={(event) => {
				value = option.type;
				notifyAutosave(event.currentTarget);
			}}
		>
			<Icon class="h-4 w-4 {option.color}" />
		</SiteOptionButton>
	{/each}
</div>
