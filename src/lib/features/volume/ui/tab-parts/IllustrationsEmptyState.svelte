<script lang="ts">
	import { Image as ImageIcon } from '@lucide/svelte';
	import { Empty } from '$lib/shared/ui/empty';
	import { strings } from '$lib/shared/constants';
</script>

<Empty class="gap-0 rounded-2xl border border-dashed border-border/60 bg-muted/20 p-12 text-center">
	<ImageIcon class="mb-3 h-10 w-10 text-muted-foreground/60" />
	<h3 class="text-base font-semibold text-foreground">
		{strings.volume.illustrationsEmptyTitle}
	</h3>
	<p class="mt-1 max-w-sm text-xs text-muted-foreground">
		{strings.volume.illustrationsEmptyDesc}
	</p>
</Empty>
