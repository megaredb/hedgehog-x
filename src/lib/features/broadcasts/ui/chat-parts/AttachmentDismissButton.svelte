<script lang="ts">
	import { X } from '@lucide/svelte';

	interface Props {
		label: string;
		onclick: () => void;
	}

	let { label, onclick }: Props = $props();
</script>

<button
	type="button"
	class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
	{onclick}
	aria-label={label}><X class="h-3.5 w-3.5" /></button
>
