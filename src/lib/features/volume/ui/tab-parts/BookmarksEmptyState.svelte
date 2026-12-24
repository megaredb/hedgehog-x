<script lang="ts">
	import { Bookmark } from '@lucide/svelte';
	import { Empty } from '$lib/shared/ui/empty';
	import { strings } from '$lib/shared/constants';
</script>

<Empty class="gap-0 px-6 py-14 text-center">
	<div
		class="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground"
	>
		<Bookmark class="h-7 w-7" />
	</div>
	<h2 class="text-base font-semibold">{strings.volume.bookmarksEmptyTitle}</h2>
	<p class="mt-1.5 max-w-md text-sm text-muted-foreground">
		{strings.volume.bookmarksEmptyDesc}
	</p>
</Empty>
