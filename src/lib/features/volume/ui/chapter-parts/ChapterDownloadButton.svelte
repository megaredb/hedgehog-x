<script lang="ts">
	import { Download as DownloadButton } from '$lib/features/downloads';
	import type { OfflineChapter } from '$lib/features/offline-db';
	import type { ChapterDownloadVersion } from './chapter-row';

	interface Props {
		chapter: OfflineChapter;
		version?: ChapterDownloadVersion;
	}
	let { chapter, version }: Props = $props();
</script>

<DownloadButton
	{chapter}
	{version}
	class="h-11 min-w-11 sm:h-8 sm:min-w-8"
	data-guide="chapter-download"
/>
