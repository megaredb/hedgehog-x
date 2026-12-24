<script lang="ts">
	import { BookOpen, Plus } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { contentPlural } from './content-page';

	let { bookCount, onNewBook }: { bookCount: number; onNewBook: () => void } = $props();
</script>

<header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
	<div>
		<h1 class="type-page-title">{adminStrings.contentTitle}</h1>
		<p class="mt-1 max-w-2xl text-sm text-muted-foreground">
			{adminStrings.contentSubtitle}
		</p>
	</div>
	<div class="flex shrink-0 flex-wrap items-center gap-2">
		<Badge variant="outline" class="gap-1 font-mono text-[11px]">
			<BookOpen class="h-3 w-3" />
			{bookCount}
			{contentPlural(bookCount, adminStrings.contentBookForms)}
		</Badge>
		<Button size="sm" class="gap-1.5" onclick={onNewBook}>
			<Plus class="h-4 w-4" />
			{adminStrings.bookNewTitle}
		</Button>
	</div>
</header>
