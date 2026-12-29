<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import {
		CircleAlert,
		CircleCheck,
		Image as ImageIcon,
		Layers,
		Monitor,
		Server
	} from '@lucide/svelte';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { Tabs } from '$lib/shared/ui/tabs';
	import {
		ERROR_SOURCE_TABS,
		ERROR_STATUS_TABS,
		type ErrorSourceFilter,
		type ErrorStatusFilter
	} from './errors-view';

	let {
		status,
		source,
		onStatusChange,
		onSourceChange
	}: {
		status: ErrorStatusFilter;
		source: ErrorSourceFilter;
		onStatusChange: (value: ErrorStatusFilter) => void;
		onSourceChange: (value: ErrorSourceFilter) => void;
	} = $props();

	const statusItems = $derived(
		ERROR_STATUS_TABS.map((tab) => ({
			...tab,
			icon: { open: CircleAlert, resolved: CircleCheck, all: Layers }[tab.value]
		}))
	);
	const sourceItems = $derived(
		ERROR_SOURCE_TABS.map((tab) => ({
			...tab,
			icon: { all: Layers, server: Server, client: Monitor, media: ImageIcon }[tab.value]
		}))
	);
</script>

<Card class="border-border/60">
	<CardContent class="flex flex-wrap items-center justify-between gap-3 py-3">
		<div class="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
			<span class="mr-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
				>{adminStrings.statusFilterLabel}</span
			>
			<Tabs
				items={statusItems}
				value={status}
				onValueChange={onStatusChange}
				ariaLabel={adminStrings.statusFilterLabel}
			/>
		</div>

		<div class="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
			<span class="mr-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
				>{adminStrings.sourceFilterLabel}</span
			>
			<Tabs
				items={sourceItems}
				value={source}
				onValueChange={onSourceChange}
				ariaLabel={adminStrings.sourceFilterLabel}
			/>
		</div>
	</CardContent>
</Card>
