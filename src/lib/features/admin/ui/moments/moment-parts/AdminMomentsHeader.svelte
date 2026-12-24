<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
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

	const tabs = $derived(momentStatusTabs(pendingCount));
</script>

<div class="flex flex-wrap items-start justify-between gap-3">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{adminStrings.momentsTitle}</h1>
		<p class="text-sm text-muted-foreground">
			Проверка предложений таймкодов и привязок иллюстраций от пользователей перед публикацией.
		</p>
	</div>
	<div class="flex items-center gap-1.5 rounded-lg bg-muted p-1">
		{#each tabs as tab (tab.value)}
			<Button
				type="button"
				size="sm"
				variant={status === tab.value ? 'default' : 'ghost'}
				class="h-8 {tab.value === 'pending' ? 'gap-1.5 ' : ''}text-xs"
				onclick={() => onStatusChange(tab.value)}
			>
				{tab.label}
				{#if tab.count !== null && tab.count > 0}
					<Badge variant="secondary" class="h-4 px-1.5 text-[10px]">{tab.count}</Badge>
				{/if}
			</Button>
		{/each}
	</div>
</div>
