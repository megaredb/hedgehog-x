<script lang="ts">
	import * as Tabs from '$lib/shared/ui/tabs';

	let value = $state('root');
	const items = [
		{
			value: 'root',
			label: 'Root',
			text: 'Tabs.Root держит value (VolumeTab) и раздаёт контекст.'
		},
		{ value: 'list', label: 'List', text: 'Tabs.List + Tabs.Trigger — бар вкладок.' },
		{ value: 'content', label: 'Content', text: 'Tabs.Content показывает панель активной вкладки.' }
	];
</script>

<Tabs.Root bind:value class="w-full">
	<Tabs.List class="w-full">
		{#each items as item (item.value)}
			<Tabs.Trigger value={item.value} class="flex-1">{item.label}</Tabs.Trigger>
		{/each}
	</Tabs.List>
	{#each items as item (item.value)}
		<Tabs.Content
			value={item.value}
			class="rounded-lg border border-border/60 bg-card p-3 text-xs text-muted-foreground"
		>
			{item.text}
		</Tabs.Content>
	{/each}
</Tabs.Root>
