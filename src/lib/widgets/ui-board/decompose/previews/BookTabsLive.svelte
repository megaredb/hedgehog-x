<script lang="ts">
	import { BookTabs } from '$lib/widgets/book-tabs';
	import * as Tabs from '$lib/shared/ui/tabs';
	import type { VolumeTab, VolumeVersionOption } from '$lib/features/volume/model';
	import ChaptersPanelPreview from './parts/ChaptersPanelPreview.svelte';
	import BookmarksPanelPreview from './parts/BookmarksPanelPreview.svelte';
	import IllustrationsPanelPreview from './parts/IllustrationsPanelPreview.svelte';
	import CommentsPanelPreview from './parts/CommentsPanelPreview.svelte';

	let activeTab = $state<VolumeTab>('chapters');
	let selectedVersionId = $state('default');
	const versionOptions: VolumeVersionOption[] = [
		{ id: 'default', label: 'Основная', description: 'Озвучка по умолчанию' },
		{ id: 'alt', label: 'Альтернативная', description: 'Вторая версия озвучки' }
	];
</script>

<div class="w-full">
	<BookTabs
		bind:value={activeTab}
		chaptersCount={12}
		bookmarksCount={3}
		{versionOptions}
		bind:selectedVersionId
	>
		<Tabs.Content value="chapters" class="outline-none">
			<ChaptersPanelPreview />
		</Tabs.Content>
		<Tabs.Content value="bookmarks" class="outline-none">
			<BookmarksPanelPreview />
		</Tabs.Content>
		<Tabs.Content value="illustrations" class="outline-none">
			<IllustrationsPanelPreview />
		</Tabs.Content>
		<Tabs.Content value="comments" class="outline-none">
			<CommentsPanelPreview />
		</Tabs.Content>
	</BookTabs>
</div>
