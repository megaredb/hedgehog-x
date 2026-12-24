<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { adminStrings } from '$lib/shared/constants';
	import type { MediaLibraryFile } from '$lib/shared/types';

	let {
		selected,
		onreset,
		onapply
	}: {
		selected: MediaLibraryFile[];
		onreset: () => void;
		onapply: () => void;
	} = $props();
</script>

<div
	class="sticky bottom-0 z-10 -mx-1 flex items-center justify-between gap-2 border-t border-border/50 bg-popover/95 px-1 pt-3 pb-1 backdrop-blur"
>
	<p class="text-xs text-muted-foreground">
		{adminStrings.r2SelectedCountPrefix}{selected.length}
	</p>
	<div class="flex items-center gap-2">
		{#if selected.length > 0}
			<Button type="button" variant="ghost" size="sm" onclick={onreset}>Сбросить</Button>
		{/if}
		<Button type="button" size="sm" disabled={selected.length === 0} onclick={onapply}>
			{adminStrings.r2AddSelectedBtn}
		</Button>
	</div>
</div>
