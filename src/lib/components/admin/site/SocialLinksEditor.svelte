<script lang="ts">
	import { X } from '@lucide/svelte';
	import SocialIcon from '$lib/components/common/SocialIcon.svelte';
	import type { SiteSocialLink, SocialIconType } from '$lib/types/site';
	import { toggleSocialLink } from '$lib/utils/social-links';
	import { notifyAutosave } from '$lib/actions/autosave';
	import strings from '$lib/constants/strings';

	let {
		links = $bindable<SiteSocialLink[]>([]),
		includeGithub = false
	}: { links?: SiteSocialLink[]; includeGithub?: boolean } = $props();

	const types = $derived<SocialIconType[]>(
		includeGithub
			? ['github', 'vk', 'telegram', 'discord', 'website']
			: ['vk', 'telegram', 'discord', 'website']
	);

	const labels: Record<SocialIconType, string> = {
		vk: 'VK',
		telegram: 'Telegram',
		discord: 'Discord',
		boosty: 'Boosty',
		github: 'GitHub',
		website: strings.admin.socialWebsiteLabel
	};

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
			<button
				type="button"
				class="flex h-8 w-8 items-center justify-center rounded-lg border transition {active
					? 'border-primary/40 bg-primary/10'
					: selected
						? 'border-amber-500/40 bg-amber-500/10'
						: 'border-border/60 bg-background hover:bg-muted'}"
				title={selected
					? link?.url.trim()
						? active
							? strings.admin.socialDisablePrefix + labels[type]
							: strings.admin.socialEnablePrefix + labels[type]
						: strings.admin.socialRemovePrefix + labels[type]
					: strings.admin.socialAddPrefix + labels[type]}
				aria-label={selected
					? link?.url.trim()
						? active
							? strings.admin.socialDisablePrefix + labels[type]
							: strings.admin.socialEnablePrefix + labels[type]
						: strings.admin.socialRemovePrefix + labels[type]
					: strings.admin.socialAddPrefix + labels[type]}
				aria-pressed={selected}
				onclick={(event) => toggle(type, event.currentTarget)}
			>
				<SocialIcon {type} size={16} class={active ? '' : 'opacity-45'} />
			</button>
		{/each}
	</div>

	{#each links as link, index (link.type)}
		<div class="flex items-center gap-2 {link.enabled === false ? 'opacity-55' : ''}">
			<SocialIcon type={link.type} size={16} class="h-8 w-8 rounded-lg bg-muted/40" />
			<input
				bind:value={link.url}
				placeholder={strings.admin.socialLinkPlaceholderPrefix + labels[link.type]}
				maxlength="1024"
				class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
			/>
			<button
				type="button"
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
				aria-label={strings.admin.socialDeletePrefix + labels[link.type]}
				title={strings.admin.socialDeletePrefix + labels[link.type]}
				onclick={(event) => remove(index, event.currentTarget)}
			>
				<X class="h-3.5 w-3.5" />
			</button>
		</div>
	{/each}
</div>
