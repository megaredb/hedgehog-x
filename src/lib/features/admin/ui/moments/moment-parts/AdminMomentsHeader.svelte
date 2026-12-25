<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Tabs } from '$lib/shared/ui/tabs';
	import { CircleCheck, CircleX, Clock } from '@lucide/svelte';
	import { momentStatusTabs, type MomentStatus } from './moments';

	let {
		status,
		pendingCount,
		onStatusChange
	}: {
		status: MomentStatus;
		pendingCount: number;
		onStatusChange: (status: MomentStatus) => void;
	} = $props();

	const tabs = $derived(
		momentStatusTabs(pendingCount).map((tab) => ({
			...tab,
			label: tab.value === 'pending' ? 'Проверка' : tab.label,
			icon: { pending: Clock, approved: CircleCheck, rejected: CircleX }[tab.value]
		}))
	);
</script>

<div class="flex flex-wrap items-start justify-between gap-3">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{adminStrings.momentsTitle}</h1>
		<p class="text-sm text-muted-foreground">
			Проверка предложений таймкодов и привязок иллюстраций от пользователей перед публикацией.
		</p>
	</div>
	<Tabs items={tabs} value={status} onValueChange={onStatusChange} ariaLabel="Статусы моментов" />
</div>
