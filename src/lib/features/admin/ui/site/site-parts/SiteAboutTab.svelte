<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { GripVertical, UserRound } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import AboutPeopleBlock from './AboutPeopleBlock.svelte';
	import type { SiteAboutState, SiteBlockDragState } from './site-page';

	let {
		about = $bindable<SiteAboutState>(),
		blockDrag
	}: { about: SiteAboutState; blockDrag: SiteBlockDragState } = $props();
</script>

<Card class="gap-0 p-4">
	<div class="mb-4 flex items-center gap-3">
		<div
			class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-secondary/60"
		>
			{#if about.authorLogoUrl}
				<img
					src={about.authorLogoUrl}
					alt={about.authorName}
					class="h-11 w-11 rounded-xl object-cover"
				/>
			{:else}
				<UserRound class="h-6 w-6 text-muted-foreground" />
			{/if}
		</div>
		<div class="min-w-0 flex-1">
			<p class="flex items-center gap-1.5 text-sm font-semibold">
				<UserRound class="h-4 w-4 text-primary" />
				{adminStrings.siteAuthorTitle}
			</p>
			<p class="text-xs text-muted-foreground">
				{adminStrings.siteAuthorCardDesc}
			</p>
		</div>
		<label class="flex items-center gap-2 text-xs text-muted-foreground">
			{adminStrings.siteShowLabel}
			<Switch bind:checked={about.authorEnabled} aria-label={adminStrings.siteShowAuthorAria} />
		</label>
	</div>
	<div class="grid gap-4 md:grid-cols-2">
		<div class="space-y-1.5">
			<Label for="author-name">{adminStrings.siteAuthorNameLabel}</Label>
			<Input id="author-name" bind:value={about.authorName} maxlength={255} />
		</div>
		<div class="space-y-1.5">
			<Label for="author-logo">{adminStrings.siteAuthorLogoLabel}</Label>
			<Input id="author-logo" bind:value={about.authorLogoUrl} maxlength={1024} />
		</div>
		<div class="space-y-1.5 md:col-span-2">
			<Label for="site-content">{adminStrings.siteAuthorDescLabel}</Label>
			<Textarea
				id="site-content"
				name="content"
				bind:value={about.content}
				rows={3}
				maxlength={12000}
			/>
		</div>
	</div>
</Card>

<div class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
	<GripVertical class="h-3.5 w-3.5 shrink-0" />
	{adminStrings.siteAboutOrderHint}
</div>

<AboutPeopleBlock
	kind="developer"
	bind:people={about.developers}
	bind:sectionOrder={about.sectionOrder}
	{blockDrag}
/>

<AboutPeopleBlock
	kind="credit"
	bind:people={about.credits}
	bind:sectionOrder={about.sectionOrder}
	{blockDrag}
/>
