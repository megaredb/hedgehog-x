<script lang="ts">
	import type { ImportantNotificationKind, NotificationCategory } from '$lib/entities/notification';
	import NotificationFilterTab from './NotificationFilterTab.svelte';
	import { notificationCategoryQuery } from './notifications-view';

	interface Tab<T extends string> {
		id: T;
		label: string;
		count: number;
	}

	let {
		tabs,
		importantTabs,
		category,
		importantKind,
		baseHref,
		onSelect
	}: {
		tabs: Tab<NotificationCategory>[];
		importantTabs: Tab<ImportantNotificationKind>[];
		category: NotificationCategory | null;
		importantKind: ImportantNotificationKind | null;
		baseHref: string;
		onSelect: () => void;
	} = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- query params are appended to the resolved route -->
<nav class="mb-2 flex flex-wrap items-center gap-1.5" aria-label="Категории уведомлений">
	{#each tabs as tab (tab.id)}
		<NotificationFilterTab
			href={baseHref + notificationCategoryQuery(tab.id)}
			label={tab.label}
			count={tab.count}
			active={category === tab.id}
			{onSelect}
		/>
	{/each}
</nav>

{#if category === 'important'}
	<nav class="mb-4 flex flex-wrap items-center gap-2" aria-label="Типы важных уведомлений">
		{#each importantTabs as tab (tab.id)}
			<NotificationFilterTab
				href={baseHref + notificationCategoryQuery('important', tab.id)}
				label={tab.label}
				count={tab.count}
				active={importantKind === tab.id}
				compact
				{onSelect}
			/>
		{/each}
	</nav>
{/if}
<!-- eslint-enable svelte/no-navigation-without-resolve -->
