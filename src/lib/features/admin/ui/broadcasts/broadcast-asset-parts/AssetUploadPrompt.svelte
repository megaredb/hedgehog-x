<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { UploadCloud } from '@lucide/svelte';

	interface Props {
		title: string;
		hint: string;
		busy: boolean;
		onpick: () => void;
		buttonLabel?: string;
	}

	let { title, hint, busy, onpick, buttonLabel = 'Выбрать или загрузить в R2' }: Props = $props();
</script>

<div
	class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border/60 p-3"
>
	<div class="flex items-center gap-3">
		<UploadCloud class="h-5 w-5 shrink-0 text-muted-foreground" />
		<div>
			<p class="text-xs font-medium">{title}</p>
			<p class="text-[10px] text-muted-foreground">{hint}</p>
		</div>
	</div>
	<Button type="button" size="sm" variant="outline" loading={busy} disabled={busy} onclick={onpick}>
		<UploadCloud class="h-3.5 w-3.5" />
		{buttonLabel}
	</Button>
</div>
