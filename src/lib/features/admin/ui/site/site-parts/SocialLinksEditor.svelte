<script lang="ts">
	import { X } from '@lucide/svelte';
	import { SocialIcon } from '$lib/shared/ui/common';
	import type { SiteSocialLink, SocialIconType } from '$lib/shared/types';
	import { toggleSocialLink } from '$lib/shared/lib/utils';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { adminStrings } from '$lib/shared/constants';
	import SiteOptionButton from './SiteOptionButton.svelte';
	import { SOCIAL_ICON_LABELS } from './site-page';

	let {
		links = $bindable<SiteSocialLink[]>([]),
		includeGithub = false
	}: { links?: SiteSocialLink[]; includeGithub?: boolean } = $props();

	const types = $derived<SocialIconType[]>(
		includeGithub
			? ['github', 'vk', 'telegram', 'discord', 'website']
			: ['vk', 'telegram', 'discord', 'website']
	);

	function toggle(type: SocialIconType, target?: EventTarget | null) {
		links = toggleSocialLink(links, type);
		notifyAutosave(target);
	}
	function remove(index: number, target?: EventTarget | null) {
		links = links.filter((_, i) => i !== index);
		notifyAutosave(target);
	}
</script>

<div class="space-y-2">
	<div class="flex flex-wrap gap-1.5">
		{#each types as type (type)}
			{@const link = links.find((item) => item.type === type)}
			{@const selected = Boolean(link)}
			{@const active = selected && link?.enabled !== false}
			{@const label = SOCIAL_ICON_LABELS[type]}
			{@const actionLabel = selected
				? link?.url.trim()
					? active
						? adminStrings.socialDisablePrefix + label
						: adminStrings.socialEnablePrefix + label
					: adminStrings.socialRemovePrefix + label
				: adminStrings.socialAddPrefix + label}
			<SiteOptionButton
				{selected}
				tone={active ? 'primary' : 'warning'}
				label={actionLabel}
				pressed={selected}
				onclick={(event) => toggle(type, event.currentTarget)}
			>
				<SocialIcon {type} size={16} class={active ? '' : 'opacity-45'} />
			</SiteOptionButton>
		{/each}
	</div>

	{#each links as link, index (link.type)}
		<div class="flex items-center gap-2 {link.enabled === false ? 'opacity-55' : ''}">
			<SocialIcon type={link.type} size={16} class="h-8 w-8 rounded-lg bg-muted/40" />
			<input
				bind:value={link.url}
				placeholder={adminStrings.socialLinkPlaceholderPrefix + SOCIAL_ICON_LABELS[link.type]}
				maxlength="1024"
				class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
			/>
			<button
				type="button"
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
				aria-label={adminStrings.socialDeletePrefix + SOCIAL_ICON_LABELS[link.type]}
				title={adminStrings.socialDeletePrefix + SOCIAL_ICON_LABELS[link.type]}
				onclick={(event) => remove(index, event.currentTarget)}
			>
				<X class="h-3.5 w-3.5" />
			</button>
		</div>
	{/each}
</div>
