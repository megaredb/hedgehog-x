<script lang="ts">
	import { VolumePageNav } from '$lib/widgets/book-tabs';
	import * as Tabs from '$lib/shared/ui/tabs';
	import type { VolumeTab, VolumeVersionOption } from '$lib/features/volume/model';

	let activeTab = $state<VolumeTab>('chapters');
	let selectedVersionId = $state('default');
	// Одна версия: в узкой карточке части бар вкладок остаётся с подписями.
	const versionOptions: VolumeVersionOption[] = [
		{ id: 'default', label: 'Основная', description: 'Озвучка по умолчанию' }
	];
	const notes: Record<VolumeTab, string> = {
		chapters: 'Активная вкладка: Главы — панель списка глав.',
		bookmarks: 'Активная вкладка: Закладки — список закладок.',
		illustrations: 'Активная вкладка: Иллюстрации — галерея со спойлерами.',
		comments: 'Активная вкладка: Обсуждение — TelegramComments.'
	};
</script>

<Tabs.Root bind:value={activeTab} class="w-full">
	<VolumePageNav chaptersCount={12} bookmarksCount={3} {versionOptions} bind:selectedVersionId />
	{#each Object.entries(notes) as [tab, note] (tab)}
		<Tabs.Content
			value={tab}
			class="rounded-lg border border-dashed border-border bg-card/60 px-3 py-2 text-[11px] text-muted-foreground"
		>
			{note}
		</Tabs.Content>
	{/each}
</Tabs.Root>
