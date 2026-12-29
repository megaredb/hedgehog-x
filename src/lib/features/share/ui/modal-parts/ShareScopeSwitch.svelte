<script lang="ts">
	import { BookOpen, Radio } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import type { ShareScope } from './shareModal';

	let { scope, onSelect }: { scope: ShareScope; onSelect: (scope: ShareScope) => void } = $props();

	const SCOPE_BUTTON_CLASS =
		'flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all';
</script>

<div class="space-y-1.5">
	<div class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
		{strings.share.whatToSend}
	</div>
	<div class="grid grid-cols-2 gap-2 rounded-xl bg-muted/60 p-1">
		<button
			type="button"
			aria-pressed={scope === 'volume'}
			onclick={() => onSelect('volume')}
			class="{SCOPE_BUTTON_CLASS} {scope === 'volume'
				? 'bg-background text-foreground shadow-xs'
				: 'text-muted-foreground hover:text-foreground'}"
		>
			<BookOpen class="h-3.5 w-3.5" />
			<span>{strings.share.entireVolume}</span>
		</button>
		<button
			type="button"
			aria-pressed={scope === 'chapter'}
			onclick={() => onSelect('chapter')}
			class="{SCOPE_BUTTON_CLASS} {scope === 'chapter'
				? 'bg-background text-foreground shadow-xs'
				: 'text-muted-foreground hover:text-foreground'}"
		>
			<Radio class="h-3.5 w-3.5" />
			<span>{strings.share.chapterAndTimestamp}</span>
		</button>
	</div>
</div>
