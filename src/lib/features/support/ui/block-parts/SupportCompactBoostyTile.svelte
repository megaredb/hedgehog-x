<script lang="ts">
	import { ExternalLink } from '@lucide/svelte';
	import { BoostyIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';

	let { title, description, onOpen }: { title: string; description: string; onOpen: () => void } =
		$props();
</script>

<button
	type="button"
	onclick={onOpen}
	class="group flex w-full items-center justify-between rounded-xl border border-border/60 bg-card p-3 text-left transition-all duration-200 hover:border-orange-500/50 hover:bg-orange-500/5"
>
	<span class="sr-only">{strings.support.openBoostyAria}</span>
	<div class="flex items-center gap-3">
		<div
			class="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600"
		>
			<BoostyIcon size={18} class="text-orange-600" />
		</div>
		<div>
			{#if title.trim()}
				<p
					class="text-sm font-semibold text-foreground transition-colors group-hover:text-orange-600"
				>
					{title}
				</p>
			{/if}
			{#if description.trim()}
				<p class="line-clamp-1 text-xs text-muted-foreground">
					{description}
				</p>
			{/if}
		</div>
	</div>
	<ExternalLink class="h-4 w-4 shrink-0 text-muted-foreground" />
</button>
