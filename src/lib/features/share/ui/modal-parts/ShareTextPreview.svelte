<script lang="ts">
	import { Check, Copy } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	let { text, copied, onCopy }: { text: string; copied: boolean; onCopy: () => void } = $props();
</script>

<div class="space-y-1.5">
	<div class="flex items-center justify-between text-xs">
		<span class="font-semibold tracking-wider text-muted-foreground uppercase">
			{strings.share.forMessengers}
		</span>
		<button
			type="button"
			class="flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
			onclick={onCopy}
		>
			{#if copied}
				<Check class="h-3 w-3 text-success-500" />
				<span class="font-semibold text-success-500">{strings.share.textCopied}</span>
			{:else}
				<Copy class="h-3 w-3" />
				<span>{strings.share.copyText}</span>
			{/if}
		</button>
	</div>
	<div
		class="rounded-xl border border-border/60 bg-muted/40 p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap text-foreground/90 select-all"
	>
		{text}
	</div>
</div>
