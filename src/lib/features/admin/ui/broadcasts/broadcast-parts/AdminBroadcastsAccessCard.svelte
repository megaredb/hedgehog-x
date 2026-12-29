<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { adminStrings } from '$lib/shared/constants';
	import { Card } from '$lib/shared/ui/card';
	import { Switch } from '$lib/shared/ui/switch';
	import * as Tooltip from '$lib/shared/ui/tooltip';
	import { CircleHelp, Eye } from '@lucide/svelte';
	import { autosave, autosaveEnhance, type AutosaveStatus } from '$lib/shared/lib/actions/autosave';
	import AutosaveStatusPill from '$lib/features/admin/ui/AutosaveStatusPill.svelte';
	import type { AdminBroadcastsPageData } from '$lib/server/admin-broadcasts-page';

	let { settings }: { settings: AdminBroadcastsPageData['featureSettings'] } = $props();

	let broadcastViewAll = $state(untrack(() => settings.broadcastViewAll));
	let broadcastCreateAll = $state(untrack(() => settings.broadcastCreateAll));
	let broadcastCoverUploads = $state(untrack(() => settings.broadcastCoverUploads));
	let accessStatus = $state<AutosaveStatus>('idle');
</script>

{#snippet help(label: string, text: string)}
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<button
					type="button"
					aria-label={label}
					class="inline-grid size-4 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					{...props}
				>
					<CircleHelp class="h-3.5 w-3.5" aria-hidden="true" />
				</button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content sideOffset={4} class="max-w-xs">{text}</Tooltip.Content>
	</Tooltip.Root>
{/snippet}

<Card id="broadcast-access" class="gap-0 p-3.5 xl:h-full">
	<form
		method="POST"
		action="?/saveAccess"
		use:enhance={autosaveEnhance()}
		use:autosave={{
			delay: 600,
			onStatusChange: (status) => {
				accessStatus = status;
			}
		}}
		class="flex flex-wrap items-center gap-x-5 gap-y-3"
	>
		<input type="hidden" name="broadcastViewAll" value={broadcastViewAll ? 'true' : 'false'} />
		<input type="hidden" name="broadcastCreateAll" value={broadcastCreateAll ? 'true' : 'false'} />
		<input
			type="hidden"
			name="broadcastCoverUploads"
			value={broadcastCoverUploads ? 'true' : 'false'}
		/>
		<span class="flex items-center gap-2 text-sm font-semibold">
			<Eye class="h-4 w-4 text-primary" />
			{adminStrings.broadcastsAccessTitle}
		</span>
		<div class="flex flex-wrap items-center gap-x-5 gap-y-2">
			<div class="flex items-center gap-1.5 text-xs">
				<span id="broadcast-view-all-label">{adminStrings.broadcastsViewAllLabel}</span>
				{@render help(adminStrings.broadcastsViewAllLabel, adminStrings.broadcastsViewAllDesc)}
				<Switch bind:checked={broadcastViewAll} aria-labelledby="broadcast-view-all-label" />
			</div>
			<div class="flex items-center gap-1.5 text-xs">
				<span id="broadcast-create-all-label">{adminStrings.broadcastsCreateAllLabel}</span>
				{@render help(adminStrings.broadcastsCreateAllLabel, adminStrings.broadcastsCreateAllDesc)}
				<Switch bind:checked={broadcastCreateAll} aria-labelledby="broadcast-create-all-label" />
			</div>
			<div class="flex items-center gap-1.5 text-xs">
				<span id="broadcast-cover-uploads-label">
					{adminStrings.broadcastsCoverUploadsLabel}
				</span>
				{@render help(
					adminStrings.broadcastsCoverUploadsLabel,
					adminStrings.broadcastsCoverUploadsDesc
				)}
				<Switch
					bind:checked={broadcastCoverUploads}
					aria-labelledby="broadcast-cover-uploads-label"
				/>
			</div>
		</div>
		<span class="ml-auto"><AutosaveStatusPill status={accessStatus} /></span>
	</form>
</Card>
