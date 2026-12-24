<script lang="ts">
	import { Check, Copy } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';

	let {
		shareUrl,
		copied,
		error = '',
		onCopy
	}: {
		shareUrl: string;
		copied: boolean;
		error?: string;
		onCopy: () => void;
	} = $props();
</script>

<div class="space-y-1.5">
	<label
		for="share-url-input"
		class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
	>
		{strings.share.directLink}
	</label>
	<div class="flex items-center gap-2">
		<Input
			id="share-url-input"
			readonly
			value={shareUrl}
			class="bg-muted/30 font-mono text-xs select-all"
		/>
		<Button
			type="button"
			variant="outline"
			size="sm"
			class="shrink-0 gap-1.5 font-medium"
			onclick={onCopy}
		>
			{#if copied}
				<Check class="h-3.5 w-3.5 text-success-500" />
				<span class="text-success-500">{strings.share.copied}</span>
			{:else}
				<Copy class="h-3.5 w-3.5" />
				<span>{strings.share.copy}</span>
			{/if}
		</Button>
	</div>
	{#if error}
		<p class="mt-1 text-xs text-destructive" role="alert">{error}</p>
	{/if}
</div>
