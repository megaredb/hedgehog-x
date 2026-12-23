<script lang="ts">
	import { SocialIcon } from '$lib/shared/ui/common';
	import type { SocialIconType } from '$lib/shared/types';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { adminStrings } from '$lib/shared/constants';

	let {
		value = $bindable<SocialIconType>('website'),
		types = ['vk', 'telegram', 'discord', 'boosty', 'website'] as SocialIconType[]
	}: { value?: SocialIconType; types?: SocialIconType[] } = $props();

	const labels: Record<SocialIconType, string> = {
		vk: 'VK',
		telegram: 'Telegram',
		discord: 'Discord',
		boosty: 'Boosty',
		github: 'GitHub',
		website: adminStrings.socialWebsiteLabel
	};
</script>

<div class="flex flex-wrap gap-1">
	{#each types as type (type)}
		<button
			type="button"
			class="flex h-8 w-8 items-center justify-center rounded-lg border transition {value === type
				? 'border-primary/40 bg-primary/10'
				: 'border-border/60 bg-background hover:bg-muted'}"
			title={labels[type]}
			aria-label={labels[type]}
			onclick={(event) => {
				value = type;
				notifyAutosave(event.currentTarget);
			}}
		>
			<SocialIcon {type} size={16} />
		</button>
	{/each}
</div>
