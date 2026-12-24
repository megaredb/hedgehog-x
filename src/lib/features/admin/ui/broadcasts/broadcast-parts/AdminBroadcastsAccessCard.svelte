<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { adminStrings } from '$lib/shared/constants';
	import { Switch } from '$lib/shared/ui/switch';
	import { Eye } from '@lucide/svelte';
	import { autosave, autosaveEnhance, type AutosaveStatus } from '$lib/shared/lib/actions/autosave';
	import AutosaveStatusPill from '$lib/features/admin/ui/AutosaveStatusPill.svelte';
	import type { AdminBroadcastsPageData } from '$lib/server/admin-broadcasts-page';

	let {
		settings,
		open = false
	}: { settings: AdminBroadcastsPageData['featureSettings']; open?: boolean } = $props();

	let broadcastViewAll = $state(untrack(() => settings.broadcastViewAll));
	let broadcastCreateAll = $state(untrack(() => settings.broadcastCreateAll));
	let broadcastCoverUploads = $state(untrack(() => settings.broadcastCoverUploads));
	let accessStatus = $state<AutosaveStatus>('idle');
</script>

<details
	id="broadcast-access"
	{open}
	class="group rounded-xl border border-border/60 bg-card text-sm shadow-xs ring-1 ring-foreground/10"
>
	<summary
		class="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 select-none"
	>
		<span class="flex items-center gap-2 font-semibold">
			<Eye class="h-4 w-4 text-primary" />
			{adminStrings.broadcastsAccessTitle}
		</span>
		<span class="text-xs text-muted-foreground group-open:hidden">Показать настройки</span>
		<span class="hidden text-xs text-muted-foreground group-open:inline">Свернуть</span>
	</summary>
	<div class="space-y-3 border-t border-border/50 px-4 py-4">
		<div class="flex flex-wrap items-start justify-between gap-2">
			<p class="text-xs text-muted-foreground">{adminStrings.broadcastsAccessDesc}</p>
			<AutosaveStatusPill status={accessStatus} />
		</div>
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
			class="space-y-4"
		>
			<input type="hidden" name="broadcastViewAll" value={broadcastViewAll ? 'true' : 'false'} />
			<input
				type="hidden"
				name="broadcastCreateAll"
				value={broadcastCreateAll ? 'true' : 'false'}
			/>
			<input
				type="hidden"
				name="broadcastCoverUploads"
				value={broadcastCoverUploads ? 'true' : 'false'}
			/>
			<label class="flex items-start justify-between gap-4">
				<span>
					<span class="block text-sm font-medium">{adminStrings.broadcastsViewAllLabel}</span>
					<span class="mt-0.5 block text-xs text-muted-foreground"
						>{adminStrings.broadcastsViewAllDesc}</span
					>
				</span>
				<Switch bind:checked={broadcastViewAll} aria-label={adminStrings.broadcastsViewAllLabel} />
			</label>
			<label class="flex items-start justify-between gap-4">
				<span>
					<span class="block text-sm font-medium">{adminStrings.broadcastsCreateAllLabel}</span>
					<span class="mt-0.5 block text-xs text-muted-foreground"
						>{adminStrings.broadcastsCreateAllDesc}</span
					>
				</span>
				<Switch
					bind:checked={broadcastCreateAll}
					aria-label={adminStrings.broadcastsCreateAllLabel}
				/>
			</label>
			<label class="flex items-start justify-between gap-4">
				<span>
					<span class="block text-sm font-medium">{adminStrings.broadcastsCoverUploadsLabel}</span>
					<span class="mt-0.5 block text-xs text-muted-foreground"
						>{adminStrings.broadcastsCoverUploadsDesc}</span
					>
				</span>
				<Switch
					bind:checked={broadcastCoverUploads}
					aria-label={adminStrings.broadcastsCoverUploadsLabel}
				/>
			</label>
		</form>
	</div>
</details>
