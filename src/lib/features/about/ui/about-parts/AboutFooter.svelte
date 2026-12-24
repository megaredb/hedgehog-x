<script lang="ts">
	import { Heart } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
</script>

<footer
	class="flex flex-col items-center justify-between gap-4 border-t border-border/30 pt-8 text-xs text-muted-foreground/80 sm:flex-row"
>
	<div class="flex items-center gap-1.5">
		<Heart class="h-4 w-4 animate-pulse text-destructive" />
		<span>{strings.about.madeWithLove}</span>
	</div>
	<div class="font-medium">{strings.about.copyright}</div>
</footer>
