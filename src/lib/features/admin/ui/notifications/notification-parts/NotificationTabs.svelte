<script lang="ts">
	import { ListFilter, Send, Settings2, Sparkles } from '@lucide/svelte';
	import type { Component } from 'svelte';
	import type { AdminNotificationsTab } from './notifications';

	let {
		activeTab,
		campaignTotal,
		onTabChange
	}: {
		activeTab: AdminNotificationsTab;
		campaignTotal: number;
		onTabChange: (tab: AdminNotificationsTab) => void;
	} = $props();

	const tabs: Array<{
		value: AdminNotificationsTab;
		label: string;
		icon: Component<{ class?: string }>;
	}> = [
		{ value: 'send', label: 'Рассылка', icon: Send },
		{ value: 'examples', label: 'Примеры', icon: Sparkles },
		{ value: 'buttons', label: 'Кнопки Telegram', icon: Settings2 },
		{ value: 'campaigns', label: 'Последние рассылки', icon: ListFilter }
	];
</script>

<div class="flex flex-wrap gap-1.5 rounded-xl border border-border/60 bg-muted/30 p-1">
	{#each tabs as tab (tab.value)}
		<button
			type="button"
			onclick={() => onTabChange(tab.value)}
			aria-pressed={activeTab === tab.value}
			class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition {activeTab ===
			tab.value
				? 'bg-background text-foreground shadow-sm'
				: 'text-muted-foreground hover:bg-background/50 hover:text-foreground'}"
		>
			<tab.icon class="h-4 w-4" />
			{tab.label}
			{#if tab.value === 'campaigns'}
				<span class="rounded-full bg-muted px-1.5 text-[11px] tabular-nums">{campaignTotal}</span>
			{/if}
		</button>
	{/each}
</div>
