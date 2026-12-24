<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	let { isAdmin }: { isAdmin: boolean } = $props();
</script>

<div class="relative z-10 flex flex-1 items-center justify-center px-6 text-center">
	<div class="max-w-md space-y-3">
		<h1 class="type-page-title">{strings.home.emptyTitle}</h1>
		<p class="text-sm text-muted-foreground">
			{isAdmin ? strings.home.emptyDescriptionAdmin : strings.home.emptyDescription}
		</p>
		<Button href={resolve('/books')} variant="outline">{strings.home.goToCatalog}</Button>
	</div>
</div>
