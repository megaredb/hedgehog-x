<script lang="ts">
	import { SocialIcon } from '$lib/shared/ui/common';
	import type { SocialIconType } from '$lib/shared/types';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import SiteOptionButton from './SiteOptionButton.svelte';
	import { SOCIAL_ICON_LABELS } from './site-page';

	let {
		value = $bindable<SocialIconType>('website'),
		types = ['vk', 'telegram', 'discord', 'boosty', 'website'] as SocialIconType[]
	}: { value?: SocialIconType; types?: SocialIconType[] } = $props();
</script>

<div class="flex flex-wrap gap-1">
	{#each types as type (type)}
		<SiteOptionButton
			selected={value === type}
			label={SOCIAL_ICON_LABELS[type]}
			onclick={(event) => {
				value = type;
				notifyAutosave(event.currentTarget);
			}}
		>
			<SocialIcon {type} size={16} />
		</SiteOptionButton>
	{/each}
</div>
